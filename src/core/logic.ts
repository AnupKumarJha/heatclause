import { AIR_CAP_F, WBGT_CAP_C } from './bands.ts';
import { nioshLimitC, toC, toF, WORK_WATTS } from './quantities.ts';
import type {
  Comparison,
  DayFacts,
  HourInput,
  Measure,
  Op,
  Outcome,
  Quantity,
  ReasonCode,
  ScheduleRow,
  Setting,
  State,
  Test,
} from './types.ts';

/** Differences smaller than this are binary rounding, not heat. 35.0 °C must be exactly 95 °F. */
const EPSILON = 1e-9;

const RANK: Record<State, number> = { not: 0, unknown: 1, may: 2, applied: 3 };

const meets = (op: Op, x: number, limit: number): boolean => {
  switch (op) {
    case 'gt':
      return x > limit + EPSILON;
    case 'gte':
      return x >= limit - EPSILON;
    case 'lt':
      return x < limit - EPSILON;
    case 'lte':
      return x <= limit + EPSILON;
  }
};

const plain = (state: State, reasons: ReasonCode[] = []): Outcome => ({ state, reasons, capped: false });
const yes = (b: boolean): Outcome => plain(b ? 'applied' : 'not');

/** Whether a value known only within a range is past a limit. */
export function compareRange(
  op: Op,
  q: { value: number; lo: number; hi: number },
  limit: number,
): Pick<Outcome, 'state' | 'lean'> {
  const rising = op === 'gt' || op === 'gte';
  if (meets(op, rising ? q.lo : q.hi, limit)) return { state: 'applied' };
  if (meets(op, rising ? q.hi : q.lo, limit))
    return { state: 'may', lean: meets(op, q.value, limit) ? 'over' : 'under' };
  return { state: 'not' };
}

/** All must hold: the least certain part decides. */
function all(parts: Outcome[]): Outcome {
  return join(parts, (a, b) => RANK[a.state] - RANK[b.state] || leanRank(a) - leanRank(b), 1);
}

/** One is enough: the most certain part decides, whatever is unknown about the others. */
function any(parts: Outcome[]): Outcome {
  return join(parts, (a, b) => RANK[b.state] - RANK[a.state] || leanRank(b) - leanRank(a), -1);
}

const leanRank = (o: Outcome) => (o.lean === 'over' ? 1 : 0);

/** `tightest` is 1 to report the smallest margin among equals (all must hold) and -1 for the largest (one will do). */
function join(parts: Outcome[], order: (a: Outcome, b: Outcome) => number, tightest: 1 | -1): Outcome {
  if (parts.length === 0) throw new Error('A rule has an empty list of conditions.');
  const sorted = [...parts].sort(order);
  const top = sorted[0] as Outcome;
  const level = sorted.filter((p) => p.state === top.state && p.lean === top.lean);
  // "Applied" can come from a clock window that has no margin, so the measured part's figures are kept for the reader.
  // A "not" that came from the kind of work must not borrow a figure that had nothing to do with it.
  const candidates = level.some((p) => p.margin) || RANK[top.state] < RANK.may ? level : sorted;
  const margin = candidates.flatMap((p) => p.margin ?? []).sort((a, b) => tightest * (a.value - b.value))[0];
  const part = parts.find((p) => p.part)?.part;
  return {
    state: top.state,
    lean: top.lean,
    reasons: [...new Set(sorted.filter((p) => p.state === top.state).flatMap((p) => p.reasons))],
    margin,
    part: top.state === 'not' ? undefined : part,
    capped: level.some((p) => p.capped),
  };
}

function quantityFor(measure: Measure, h: HourInput, s: Setting, day: DayFacts): Quantity | undefined {
  switch (measure) {
    case 'wbgt_c':
      return h.wbgt;
    case 'air_c':
      return h.air;
    case 'heat_index_f':
      return h.heatIndexF;
    case 'kma_apparent_c':
      return h.kmaC;
    case 'wet_bulb_c':
      return h.wetBulb;
    case 'globe_c':
      return h.globe;
    case 'day_max_air_c':
      return s.forecastHighC === undefined ? day.max : typed(s.forecastHighC);
  }
}

const typed = (value: number): Quantity => ({
  value,
  lo: value,
  hi: value,
  mean: value,
  from: 'typed',
  count: 1,
});

/** Why a quantity is missing. A named problem first, then the plain absence. */
function whyMissing(measure: Measure, h: HourInput): ReasonCode[] {
  const named = [...new Set(h.problems.filter((p) => p.affects.includes(measure)).map((p) => p.code))];
  if (named.length) return named;
  if (h.readings.length === 0) return ['NO_WEATHER'];
  switch (measure) {
    case 'wbgt_c':
      return ['NO_WBGT'];
    case 'wet_bulb_c':
      return ['NO_WET_BULB'];
    case 'globe_c':
      return ['NO_GLOBE'];
    case 'heat_index_f':
    case 'kma_apparent_c':
      return h.air ? ['NO_HUMIDITY'] : ['NO_WEATHER'];
    default:
      return ['NO_WEATHER'];
  }
}

const inUnit = (measure: Measure, unit: 'C' | 'F') => {
  const native = measure === 'heat_index_f' ? 'F' : 'C';
  return native === unit ? (x: number) => x : unit === 'F' ? toF : toC;
};

/** True for a limit above the level at which the study supports an estimate saying "applied". */
function aboveCap(measure: Measure, limit: number, unit: 'C' | 'F'): boolean {
  if (measure === 'wbgt_c') return (unit === 'F' ? toC(limit) : limit) > WBGT_CAP_C + EPSILON;
  if (measure === 'air_c' || measure === 'day_max_air_c')
    return (unit === 'F' ? limit : toF(limit)) > AIR_CAP_F + EPSILON;
  return false;
}

function comparison(t: Comparison, h: HourInput, s: Setting, day: DayFacts): Outcome {
  const q = quantityFor(t.measure, h, s, day);
  if (!q) {
    const why = whyMissing(t.measure, h);
    return plain('unknown', t.proxy ? ['NEEDS_OFFICIAL_FORECAST', ...why] : why);
  }
  const convert = inUnit(t.measure, t.unit);
  const shift = t.averaging === 'hour-mean' ? q.mean - q.value : 0;
  const v = {
    value: convert(q.value + shift),
    lo: convert(q.lo + shift),
    hi: convert(q.hi + shift),
  };
  const out: Outcome = { ...compareRange(t.op, v, t.value), reasons: [], capped: false };
  const rising = t.op === 'gt' || t.op === 'gte';
  out.margin = {
    value: rising ? v.value - t.value : t.value - v.value,
    unit: t.unit,
    limit: t.value,
    measure: t.measure,
  };

  if (t.measure === 'kma_apparent_c') {
    const month = Number(h.clock.date.slice(5, 7));
    if (month < 5 || month > 9) out.reasons.push('KMA_SEASON');
  }
  // The day may have been hotter in an hour we do not have.
  if (t.averaging === 'day-max' && q.from !== 'typed' && !day.complete) {
    const couldChange = rising ? out.state === 'not' : out.state !== 'not';
    if (couldChange) return { ...out, state: 'unknown', lean: undefined, reasons: ['NO_WEATHER'] };
  }
  const proxied = t.proxy !== undefined && q.from !== 'typed';
  if (proxied) out.reasons.push('PROXY');
  const tooHigh = rising && q.from === 'estimate' && aboveCap(t.measure, t.value, t.unit);
  if (out.state === 'applied' && (proxied || tooHigh)) {
    out.state = 'may';
    out.lean = 'over';
    out.capped = true;
    if (tooHigh) out.reasons.push('EST_CAP');
  }
  return out;
}

function season(from: string, to: string, date: string): Outcome {
  const d = date.slice(5);
  return yes(from <= to ? d >= from && d <= to : d >= from || d <= to);
}

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hhmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function clockWindow(from: string, to: string, hour: number): Outcome {
  const a = minutes(from);
  const b = minutes(to);
  const windows =
    a < b
      ? [[a, b]]
      : [
          [a, 1440],
          [0, b],
        ];
  for (const [start, end] of windows as [number, number][]) {
    const lo = Math.max(start, hour * 60);
    const hi = Math.min(end, hour * 60 + 60);
    if (hi <= lo) continue;
    return hi - lo === 60
      ? plain('applied')
      : { ...plain('applied'), part: { from: hhmm(lo), to: hhmm(hi) } };
  }
  return plain('not');
}

type SettingTest = Extract<Test, { setting: unknown }>['setting'];

function settingTest(t: SettingTest, s: Setting): Outcome {
  const parts: Outcome[] = [];
  if (t.where) parts.push(yes(t.where.includes(s.where)));
  if (t.work) parts.push(yes(t.work.includes(s.work)));
  if (t.sector) {
    const unclear = t.sectorUnclear?.includes(s.sector) ?? false;
    parts.push(unclear ? plain('unknown', ['SECTOR_UNCLEAR']) : yes(t.sector.includes(s.sector)));
  }
  if (t.longWork) parts.push(yes(s.longWork));
  if (t.usedToHeat !== undefined) parts.push(yes(t.usedToHeat === s.usedToHeat));
  return all(parts);
}

/** The row a dry-bulb reading falls in. A reading between two rows belongs to the hotter one. */
export const scheduleRow = (rows: ScheduleRow[], dry: number): ScheduleRow | undefined =>
  dry < (rows[0]?.from ?? 0) - EPSILON ? undefined : rows.find((r) => dry <= r.to + EPSILON);

function schedule(rows: ScheduleRow[], shadeAbove: number, h: HourInput, s: Setting): Outcome {
  const wet = h.wetBulb;
  const hottest = [h.air, h.globe].filter((q) => q !== undefined).sort((a, b) => b.value - a.value)[0];
  if (!wet) return plain('unknown', whyMissing('wet_bulb_c', h));
  if (!hottest) return plain('unknown', whyMissing('air_c', h));
  const last = rows.at(-1) as ScheduleRow;
  if (hottest.value > last.to + EPSILON) return plain('unknown', ['OUT_OF_SCHEDULE']);
  const allowance = Math.max(0, (s.outsideShadeWetBulbC ?? 0) - shadeAbove);
  const limitAt = (dry: number) => {
    const row = scheduleRow(rows, dry);
    return row ? row.maxWetBulb + allowance : dry > last.to ? last.maxWetBulb + allowance : Infinity;
  };
  const limit = limitAt(hottest.value);
  const out: Outcome = { ...plain('not') };
  if (Number.isFinite(limit))
    out.margin = { value: wet.value - limit, unit: 'C', limit, measure: 'wet_bulb_c' };
  // The hotter the room the lower the limit, so the far ends of both ranges bound the answer.
  if (meets('gt', wet.lo, limitAt(hottest.lo))) out.state = 'applied';
  else if (meets('gt', wet.hi, limitAt(hottest.hi)))
    Object.assign(out, { state: 'may', lean: meets('gt', wet.value, limit) ? 'over' : 'under' });
  // Hot, damp air outside would raise the limit, so without that reading the answer cannot be certain.
  if (out.state !== 'not' && s.outsideShadeWetBulbC === undefined) {
    if (out.state === 'applied') Object.assign(out, { state: 'may', lean: 'over', capped: true });
    out.reasons.push('NO_OUTSIDE_WET_BULB');
  }
  // A globe hotter than the air would lower the limit.
  if (out.state === 'not' && !h.globe && meets('gt', wet.hi, last.maxWetBulb + allowance))
    return { ...out, state: 'unknown', reasons: ['NO_GLOBE'] };
  return out;
}

/** Evaluates one condition for one hour. */
export function evaluateTest(t: Test, h: HourInput, s: Setting, day: DayFacts): Outcome {
  if ('all' in t) return all(t.all.map((x) => evaluateTest(x, h, s, day)));
  if ('any' in t) return any(t.any.map((x) => evaluateTest(x, h, s, day)));
  if ('measure' in t) return comparison(t, h, s, day);
  if ('season' in t) return season(t.season.from, t.season.to, h.clock.date);
  if ('clock' in t) return clockWindow(t.clock.from, t.clock.to, h.clock.hour);
  if ('setting' in t) return settingTest(t.setting, s);
  if ('schedule' in t) return schedule(t.schedule, t.shadeAbove, h, s);
  if ('nioshLimit' in t)
    return comparison(
      {
        measure: 'wbgt_c',
        op: 'gt',
        value: nioshLimitC(WORK_WATTS[s.work], t.nioshLimit === 'REL'),
        unit: 'C',
        averaging: 'hour-mean',
      },
      h,
      s,
      day,
    );
  if ('cannotCheck' in t) return { state: 'may', reasons: [t.cannotCheck], capped: true };
  if (s.officialWarning === undefined) return plain('unknown', ['NEEDS_OFFICIAL_WARNING']);
  return yes((t.in as string[]).includes(s.officialWarning));
}

export const stateRank = (s: State): number => RANK[s];
