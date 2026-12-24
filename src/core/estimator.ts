import { createLWBGT } from 'lwbgt';
import { AIR_BAND, type Band, HEAT_INDEX_BAND, KMA_BAND, wbgtBand } from './bands.ts';
import { heatIndexF, kmaApparentC, stullWetBulbC, toF, wbgtFromParts } from './quantities.ts';
import type { Clock, HourInput, Measure, Place, Problem, Quantity, Reading, Where } from './types.ts';

/** Accepted range for every input. A value outside it is dropped and named, never clipped. */
export const RANGES = {
  airC: [-40, 60, 'Air temperature', '°C'],
  rh: [0, 100, 'Humidity', '%'],
  wbgtC: [-10, 50, 'WBGT', '°C'],
  globeC: [-40, 100, 'Globe temperature', '°C'],
  wetBulbC: [-10, 50, 'Wet bulb', '°C'],
  windMs: [0, 60, 'Wind', 'm/s'],
  solarWm2: [-20, 1400, 'Sunlight', 'W/m²'],
  pressureHpa: [500, 1100, 'Pressure', 'hPa'],
} as const;
export type RangedField = keyof typeof RANGES;

const HUMID: Measure[] = ['heat_index_f', 'kma_apparent_c'];
const AIR: Measure[] = ['air_c', 'day_max_air_c', ...HUMID];
const FIELD_AFFECTS: Record<RangedField, Measure[]> = {
  airC: [...AIR, 'wbgt_c'],
  rh: [...HUMID, 'wbgt_c'],
  wbgtC: ['wbgt_c'],
  globeC: ['globe_c', 'wbgt_c'],
  wetBulbC: ['wet_bulb_c', 'wbgt_c'],
  windMs: ['wbgt_c'],
  solarWm2: ['wbgt_c'],
  pressureHpa: ['wbgt_c'],
};
const EVERYTHING: Measure[] = [...AIR, 'wbgt_c', 'wet_bulb_c', 'globe_c'];

/** A WBGT this far above the air temperature means one of the two is wrong. */
const MOST_ABOVE_AIR = 5;
/** So does one this far below what the air's own heat and humidity give in full shade. */
const MOST_BELOW_SHADE = 3;

export interface ModelResult {
  wbgtC: number;
  globeC: number;
  wetBulbC: number;
}

export interface Estimator {
  /** Everything one clock hour's readings can tell. A meter outranks an estimate, quantity by quantity. */
  hour(place: Place, readings: Reading[], where: Where, clock: Clock): HourInput;
  /** The physical model alone. Null when an input is missing or the model did not converge. */
  model(place: Place, r: Reading): ModelResult | null;
  /** False where WebAssembly cannot run. Air temperature, heat index and meter readings still work. */
  modelAvailable: boolean;
}

interface Sample {
  value: number;
  lo: number;
  hi: number;
}

function combine(samples: Sample[], from: Quantity['from']): Quantity | undefined {
  const top = samples.reduce<Sample | undefined>((a, b) => (a && a.value >= b.value ? a : b), undefined);
  if (!top) return undefined;
  const mean = samples.reduce((sum, s) => sum + s.value, 0) / samples.length;
  return { ...top, from, count: samples.length, mean };
}

const banded = (value: number, band: Band): Sample => ({ value, lo: value - band[1], hi: value - band[0] });

/** Loads the heat model once. Everything after that is synchronous and pure. */
export async function createEstimator(): Promise<Estimator> {
  const kernel = await createLWBGT().catch(() => null);
  // A season is counted again each time a visitor changes a limit, and the weather does not change in between.
  const seen = new WeakMap<Reading, { key: string; result: ModelResult | null }>();

  function model(place: Place, r: Reading): ModelResult | null {
    const { airC, rh, windMs, solarWm2, pressureHpa } = r;
    if (
      airC === undefined ||
      rh === undefined ||
      windMs === undefined ||
      solarWm2 === undefined ||
      pressureHpa === undefined
    )
      return null;
    if (!kernel) return null;
    const key = `${place.lat},${place.lon}`;
    const cached = seen.get(r);
    if (cached?.key === key) return cached.result;
    const d = new Date(r.utc);
    const out = kernel.calculate(
      {
        year: d.getUTCFullYear(),
        month: d.getUTCMonth() + 1,
        day: d.getUTCDate(),
        hour: d.getUTCHours(),
        minute: d.getUTCMinutes(),
        // The kernel takes whole hours only, which would put India half an hour out. UTC avoids the question.
        gmt_offset_hours: 0,
        averaging_minutes: 60,
        urban: 0,
        latitude_deg_north: place.lat,
        longitude_deg_east: place.lon,
        solar_w_m2: Math.max(0, solarWm2),
        pressure_hpa: pressureHpa,
        air_temperature_c: airC,
        relative_humidity_percent: rh,
        wind_speed_m_s: windMs,
        wind_height_m: 10,
        vertical_temperature_difference_c: -0.1,
      },
      { psychrometric: false },
    );
    const result =
      out.status !== 0 || !(out.wbgt_c > -100)
        ? null
        : { wbgtC: out.wbgt_c, globeC: out.globe_temperature_c, wetBulbC: out.natural_wet_bulb_c };
    seen.set(r, { key, result });
    return result;
  }

  function hour(place: Place, readings: Reading[], where: Where, clock: Clock): HourInput {
    const problems: Problem[] = [];
    const clean = readings.map((r) => dropOutOfRange(r, problems));
    const meters = clean.filter((r) => r.from === 'meter');
    // A room cannot be estimated from the weather outside it.
    const estimates = where === 'indoor' ? [] : clean.filter((r) => r.from === 'estimate');

    const input: HourInput = { clock, readings, problems };
    const measured = {
      air: combine(meters.flatMap(direct('airC')), 'meter'),
      wetBulb: combine(meters.flatMap(direct('wetBulbC')), 'meter'),
      globe: combine(meters.flatMap(direct('globeC')), 'meter'),
      heatIndexF: combine(meters.flatMap(derived((a, h) => heatIndexF(toF(a), h))), 'meter'),
      kmaC: combine(meters.flatMap(derived(kmaApparentC)), 'meter'),
      wbgt: combine(
        meters.flatMap((r) => meterWbgt(r, where, problems)),
        'meter',
      ),
    };
    const airs = estimates.flatMap((r) => (r.airC === undefined ? [] : [banded(r.airC, AIR_BAND)]));
    const humid = estimates.flatMap((r) =>
      r.airC === undefined || r.rh === undefined ? [] : [{ airC: r.airC, rh: r.rh }],
    );
    input.air = measured.air ?? combine(airs, 'estimate');
    input.wetBulb = measured.wetBulb;
    input.globe = measured.globe;
    input.heatIndexF =
      measured.heatIndexF ??
      combine(
        humid.map((r) => banded(heatIndexF(toF(r.airC), r.rh), HEAT_INDEX_BAND)),
        'estimate',
      );
    input.kmaC =
      measured.kmaC ??
      combine(
        humid.map((r) => banded(kmaApparentC(r.airC, r.rh), KMA_BAND)),
        'estimate',
      );
    input.wbgt = measured.wbgt;
    const contradiction = problems.some((p) => p.code === 'CONTRADICTION');
    // After a meter has contradicted itself the estimate must not quietly stand in for it.
    if (!input.wbgt && !contradiction) {
      const samples = estimates.flatMap((r) => {
        const m = model(place, r);
        if (!m && hasModelInputs(r))
          problems.push({ code: kernel ? 'MODEL_NOT_CONVERGED' : 'NO_MODEL', affects: ['wbgt_c'] });
        return m ? [banded(m.wbgtC, wbgtBand(r.windMs as number, r.solarWm2 as number, m.wbgtC))] : [];
      });
      input.wbgt = combine(samples, 'estimate');
    }
    if (where === 'indoor' && meters.length === 0)
      problems.push({ code: 'INDOOR_NO_READING', affects: EVERYTHING });
    return input;
  }

  return { hour, model, modelAvailable: kernel !== null };
}

const hasModelInputs = (r: Reading) =>
  [r.airC, r.rh, r.windMs, r.solarWm2, r.pressureHpa].every((x) => x !== undefined);

function dropOutOfRange(r: Reading, problems: Problem[]): Reading {
  const out = { ...r };
  let changed = false;
  for (const field of Object.keys(RANGES) as RangedField[]) {
    const x = r[field];
    if (x === undefined) continue;
    const [min, max, label, unit] = RANGES[field];
    if (x >= min && x <= max) continue;
    delete out[field];
    changed = true;
    problems.push({
      code: 'OUT_OF_RANGE',
      detail: `${label} ${x} ${unit} is outside ${min} to ${max}.`,
      affects: FIELD_AFFECTS[field],
    });
  }
  // The same object is returned when nothing was wrong, so that the model's result can be remembered for it.
  return changed ? out : r;
}

const direct = (field: 'airC' | 'wetBulbC' | 'globeC') => (r: Reading) => {
  const value = r[field];
  const a = r.accuracyC ?? 0;
  return value === undefined ? [] : [{ value, lo: value - a, hi: value + a }];
};

/** Heat index and Korean temperature rise with air temperature, so the ends of the range give the ends of the band. */
const derived = (f: (airC: number, rh: number) => number) => (r: Reading) => {
  if (r.airC === undefined || r.rh === undefined) return [];
  const a = r.accuracyC ?? 0;
  const value = f(r.airC, r.rh);
  return [{ value, lo: Math.min(value, f(r.airC - a, r.rh)), hi: Math.max(value, f(r.airC + a, r.rh)) }];
};

function meterWbgt(r: Reading, where: Where, problems: Problem[]): Sample[] {
  const { wetBulbC, globeC, airC } = r;
  const parts =
    wetBulbC !== undefined && globeC !== undefined && (where === 'indoor' || airC !== undefined)
      ? wbgtFromParts({ wetBulbC, globeC, airC }, where)
      : undefined;
  const value = r.wbgtC ?? parts;
  if (value === undefined) return [];
  if (airC !== undefined && value > airC + MOST_ABOVE_AIR) {
    problems.push({
      code: 'CONTRADICTION',
      detail: `WBGT ${value.toFixed(1)} °C is more than ${MOST_ABOVE_AIR} °C above the air temperature, ${airC} °C. One of them is wrong.`,
      affects: ['wbgt_c'],
    });
    return [];
  }
  const a = r.accuracyC ?? 0;
  const least = shadeWbgt(r);
  if (least !== undefined && value + a < least - MOST_BELOW_SHADE) {
    problems.push({
      code: 'CONTRADICTION',
      detail: `WBGT ${value.toFixed(1)} °C is too low for air at ${airC} °C and ${r.rh} % humidity, which give about ${least.toFixed(1)} °C even in full shade. One of them is wrong.`,
      affects: ['wbgt_c'],
    });
    return [];
  }
  return [{ value, lo: value - a, hi: value + a }];
}

/** WBGT with no sun at all. Undefined where Stull's wet-bulb formula was not made to be used. */
function shadeWbgt({ airC, rh }: Reading): number | undefined {
  if (airC === undefined || rh === undefined) return undefined;
  if (airC < -20 || airC > 50 || rh < 5 || rh > 99) return undefined;
  return 0.7 * stullWetBulbC(airC, rh) + 0.3 * airC;
}
