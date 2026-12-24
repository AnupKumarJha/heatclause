import {
  type City,
  lastDay,
  type PackedCity,
  type Place,
  type Reading,
  readWeather,
  readZone,
  unpackCity,
  weatherUrl,
  zoneUrl,
} from '../core/index.ts';

const files = import.meta.glob<PackedCity>(['../../data/cities/*.json', '!../../data/cities/index.json'], {
  import: 'default',
});

/** A bundled season. It is part of the site, so this asks no other host for anything. */
export async function citySeason(city: City): Promise<Reading[]> {
  const load = files[`../../data/cities/${city.id}.json`];
  if (!load) throw new Error(`No season for ${city.id}`);
  return unpackCity(await load());
}

export const inSeason = (city: City | null, date: string): boolean =>
  Boolean(city && date >= city.from && date <= city.to);

/** Days of a place's own calendar, both included. */
export interface Span {
  from: string;
  to: string;
}
export interface Weather extends Span {
  readings: Reading[];
}

/** One hour as it is stored: the time, then the five weather values, with null for a missing one. */
type Row = [utc: number, ...values: (number | null)[]];
const VALUES = ['airC', 'rh', 'pressureHpa', 'windMs', 'solarWm2'] as const;
interface Kept extends Span {
  place: string;
  zone: string;
  rows: Row[];
}
const KEPT = 'heatclause.weather';
const placeKey = (p: { lat: number; lon: number }) => `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;

const pack = (r: Reading): Row => [r.utc, ...VALUES.map((v) => r[v] ?? null)];
const unpack = ([utc, ...values]: Row): Reading => ({
  utc,
  from: 'estimate',
  ...Object.fromEntries(VALUES.flatMap((v, i) => (values[i] == null ? [] : [[v, values[i]]]))),
});

function keptAll(): Kept[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEPT) ?? '[]') as Kept[];
    return all.filter((k) => Array.isArray(k.rows));
  } catch {
    return [];
  }
}

/** The longest run of weather fetched earlier on this device that holds the day, so that it opens without a connection. */
export function keptWeather(p: Place, date: string): Weather | undefined {
  const best = keptAll()
    .filter((k) => k.place === placeKey(p) && k.from <= date && date <= k.to)
    .sort((a, b) => b.rows.length - a.rows.length)[0];
  return best && { from: best.from, to: best.to, readings: best.rows.map(unpack) };
}

/** The whole month around a day, or as much of it as is over. */
export function monthOf(date: string, now: number): Span {
  const [y, m] = date.split('-').map(Number) as [number, number];
  const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const last = lastDay(now);
  return { from: `${date.slice(0, 7)}-01`, to: [end, last].sort()[0] as string };
}

/** Asks Open-Meteo. Only ever called from a button that says so. */
export async function fetchWeather(
  p: { lat: number; lon: number; zone?: string },
  span: Span,
): Promise<{ zone: string }> {
  const ask = async (url: string): Promise<unknown> => (await fetch(url)).json();
  const [zone, readings] = await Promise.all([
    p.zone ?? ask(zoneUrl(p.lat, p.lon, span.from)).then(readZone),
    ask(weatherUrl(p.lat, p.lon, span.from, Date.now(), span.to)).then(readWeather),
  ]);
  const place = placeKey(p);
  const mine: Kept = { place, ...span, zone, rows: readings.map(pack) };
  const others = keptAll().filter((k) => !(k.place === place && k.from >= span.from && k.to <= span.to));
  try {
    localStorage.setItem(KEPT, JSON.stringify([mine, ...others].slice(0, 20)));
  } catch {
    // Full: the older runs make room for the one just asked for.
    localStorage.setItem(KEPT, JSON.stringify([mine]));
  }
  return { zone };
}

const METER = 'heatclause.meter';

/** Meter readings live in this tab only: another person may use the phone next. */
export function keptMeter(p: Place): Reading[] {
  try {
    const all = JSON.parse(sessionStorage.getItem(METER) ?? '{}') as Record<string, Reading[]>;
    return all[`${p.lat},${p.lon}`] ?? [];
  } catch {
    return [];
  }
}

export function keepMeter(p: Place, readings: Reading[]): void {
  try {
    sessionStorage.setItem(METER, JSON.stringify({ [`${p.lat},${p.lon}`]: readings }));
  } catch {
    // The readings then last until the page is reloaded.
  }
}
