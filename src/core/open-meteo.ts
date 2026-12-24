import type { Bi, Reading } from './types.ts';

/** The one address the site and the command line may contact, and only after the visitor asks. */
export const OPEN_METEO = 'https://archive-api.open-meteo.com/v1/archive';

/** Open-Meteo switches to a coarser source before this day, which the error study did not cover. */
export const FIRST_DAY = '2017-01-01';

const DAY = 864e5;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Why a place or day cannot be looked up, in words, or null. `now` is passed in: the library never reads the clock. */
export function checkPlace(lat: number, lon: number): Bi | null {
  if (!(Math.abs(lat) <= 66))
    return {
      en: `Latitude ${lat} is outside -66 to 66. Days without sunrise or sunset are not covered.`,
      hi: `अक्षांश ${lat}, -66 से 66 के बाहर है। जहाँ सूरज उगता या डूबता नहीं, वे दिन शामिल नहीं हैं।`,
    };
  if (!(Math.abs(lon) <= 180))
    return {
      en: `Longitude ${lon} is outside -180 to 180.`,
      hi: `देशांतर ${lon}, -180 से 180 के बाहर है।`,
    };
  return null;
}

/** The last day the archive is sure to hold in full. */
export const lastDay = (now: number): string => iso(now - DAY);

export function checkDay(date: string, now: number): Bi | null {
  const last = lastDay(now);
  if (date >= FIRST_DAY && date <= last) return null;
  return {
    en: `Weather is available from ${FIRST_DAY} to ${last}.`,
    hi: `मौसम के आँकड़े ${FIRST_DAY} से ${last} तक के मिलते हैं।`,
  };
}

/**
 * The days asked for and one more at each end, so that every local hour is there in any time zone.
 *
 * @param to the last day, when more than one is wanted
 */
export function weatherUrl(lat: number, lon: number, date: string, now: number, to = date): string {
  const [t, end] = [date, to].map((d) => Date.parse(`${d}T00:00Z`)) as [number, number];
  const query = new URLSearchParams({
    // Two decimals is about a kilometre: enough for a 9 km model, and less than a building site's exact address.
    latitude: lat.toFixed(2),
    longitude: lon.toFixed(2),
    start_date: iso(t - DAY),
    end_date: iso(Math.min(end, now - 2 * DAY) + DAY),
    hourly: 'temperature_2m,relative_humidity_2m,surface_pressure,wind_speed_10m,shortwave_radiation',
    wind_speed_unit: 'ms',
    timezone: 'GMT',
  });
  return `${OPEN_METEO}?${query}`;
}

/** Asks only for the name of the time zone. */
export function zoneUrl(lat: number, lon: number, date: string): string {
  const query = new URLSearchParams({
    latitude: lat.toFixed(2),
    longitude: lon.toFixed(2),
    start_date: date,
    end_date: date,
    timezone: 'auto',
  });
  return `${OPEN_METEO}?${query}`;
}

const failure = (json: unknown): string | undefined => {
  const j = json as { error?: boolean; reason?: string } | null;
  return j?.error ? `Open-Meteo could not answer: ${j.reason ?? 'no reason given'}` : undefined;
};

export function readZone(json: unknown): string {
  const why = failure(json);
  if (why) throw new Error(why);
  const zone = (json as { timezone?: unknown } | null)?.timezone;
  if (typeof zone !== 'string') throw new Error('Open-Meteo did not say which time zone this is.');
  return zone;
}

const COLUMNS = [
  ['airC', 'temperature_2m'],
  ['rh', 'relative_humidity_2m'],
  ['pressureHpa', 'surface_pressure'],
  ['windMs', 'wind_speed_10m'],
  ['solarWm2', 'shortwave_radiation'],
] as const;

/** Turns Open-Meteo's answer into readings. An hour it has no value for stays missing. */
export function readWeather(json: unknown): Reading[] {
  const why = failure(json);
  if (why) throw new Error(why);
  const j = json as {
    utc_offset_seconds?: number;
    hourly_units?: Record<string, string>;
    hourly?: Record<string, unknown[]>;
  } | null;
  const time = j?.hourly?.time;
  if (!Array.isArray(time) || j?.utc_offset_seconds !== 0 || j.hourly_units?.wind_speed_10m !== 'm/s')
    throw new Error('Open-Meteo answered in a form this tool does not know.');
  return time.map((t, i) => {
    const r: Reading = { utc: Date.parse(`${t}Z`), from: 'estimate' };
    for (const [field, column] of COLUMNS) {
      const x = j.hourly?.[column]?.[i];
      if (typeof x === 'number') r[field] = x;
    }
    return r;
  });
}
