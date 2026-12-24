import {
  type City,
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

interface Kept {
  key: string;
  zone: string;
  readings: Reading[];
}
const KEPT = 'heatclause.weather';
const keyOf = (p: { lat: number; lon: number }, date: string) =>
  `${p.lat.toFixed(2)},${p.lon.toFixed(2)}/${date}`;

function keptAll(): Kept[] {
  try {
    return JSON.parse(localStorage.getItem(KEPT) ?? '[]') as Kept[];
  } catch {
    return [];
  }
}

/** Weather fetched earlier on this device, so that a day once looked up opens again without a connection. */
export const keptWeather = (p: Place, date: string): Reading[] | undefined =>
  keptAll().find((k) => k.key === keyOf(p, date))?.readings;

/** Asks Open-Meteo. Only ever called from a button that says so. */
export async function fetchWeather(
  p: { lat: number; lon: number; zone?: string },
  date: string,
): Promise<{ zone: string; readings: Reading[] }> {
  const ask = async (url: string): Promise<unknown> => (await fetch(url)).json();
  const [zone, readings] = await Promise.all([
    p.zone ?? ask(zoneUrl(p.lat, p.lon, date)).then(readZone),
    ask(weatherUrl(p.lat, p.lon, date, Date.now())).then(readWeather),
  ]);
  const key = keyOf(p, date);
  try {
    const list = [{ key, zone, readings }, ...keptAll().filter((k) => k.key !== key)].slice(0, 20);
    localStorage.setItem(KEPT, JSON.stringify(list));
  } catch {
    // Full or switched off: the day still shows, it is just not kept.
  }
  return { zone, readings };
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
