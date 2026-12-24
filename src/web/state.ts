import {
  CITIES,
  type City,
  type DraftLine,
  decodeDraft,
  encodeDraft,
  type Place,
  RULES,
  type Setting,
} from '../core/index.ts';

/** Everything the address holds, so that a day, an hour and a drafted line can be sent as a link. */
export interface View {
  /** A bundled city, or null for a place typed in. */
  city: City | null;
  place: Place;
  date: string;
  /** Column of the day, which is the clock hour except on the days the clocks change. */
  column: number;
  law: 'day' | 'today';
  setting: Partial<Setting>;
  draft: DraftLine | null;
}

export const OPENING = 'patna/2024-05-30/13';

const pick = <T extends string>(x: string | null, allowed: readonly T[]): T | undefined =>
  allowed.find((a) => a === x);

function parsePlace(s: string): { city: City | null; place: Place } | null {
  const city = CITIES.find((c) => c.id === s);
  if (city) return { city, place: city.place };
  const [lat, lon, zone, law] = s.split(',');
  const [y, x] = [Number(lat), Number(lon)];
  if (!lat || !lon || !zone || !(Math.abs(y) <= 66) || !(Math.abs(x) <= 180)) return null;
  const name = zone.replaceAll('~', '/');
  try {
    new Intl.DateTimeFormat('en', { timeZone: name });
  } catch {
    return null;
  }
  const homeLaw = RULES.some((r) => r.law === law && r.kind !== 'guidance') ? law : undefined;
  return { city: null, place: { lat: y, lon: x, zone: name, homeLaw } };
}

/** Reads an address. Anything it does not understand falls back to the opening day, never to an error. */
export function parseView(hash: string): View {
  const [path = '', ...rest] = hash.replace(/^#/, '').split('&');
  const [where = '', date = '', hour = ''] = path.replaceAll('%2C', ',').split('/');
  const found = parsePlace(where);
  if (!found || !/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date)))
    return parseView(`${OPENING}${rest.length ? `&${rest.join('&')}` : ''}`);
  const q = new URLSearchParams(rest.join('&'));
  const setting: Partial<Setting> = {};
  const set = <K extends keyof Setting>(k: K, v: Setting[K] | undefined) => {
    if (v !== undefined) setting[k] = v;
  };
  set('work', pick(q.get('work'), ['light', 'moderate', 'heavy', 'very-heavy']));
  set('where', pick(q.get('where'), ['outdoor-sun', 'indoor']));
  set('sector', pick(q.get('sector'), ['construction', 'agriculture', 'other']));
  set('usedToHeat', q.get('new') === '1' ? false : undefined);
  set('officialWarning', pick(q.get('warning'), ['none', 'yellow', 'orange', 'red']));
  const high = q.get('forecast') === null ? Number.NaN : Number(q.get('forecast'));
  set('forecastHighC', high >= -40 && high <= 60 ? high : undefined);
  const column = Number(hour);
  return {
    ...found,
    date,
    column: Number.isInteger(column) && column >= 0 && column <= 24 ? column : 13,
    law: q.get('law') === 'today' ? 'today' : 'day',
    setting,
    draft: decodeDraft(q.get('draft') ?? ''),
  };
}

export function formatView(v: View): string {
  const p = v.place;
  const where =
    v.city?.id ?? [p.lat, p.lon, p.zone.replaceAll('/', '~'), ...(p.homeLaw ? [p.homeLaw] : [])].join(',');
  const s = v.setting;
  const extra = Object.entries({
    law: v.law === 'today' ? 'today' : undefined,
    work: s.work === 'heavy' ? undefined : s.work,
    where: s.where === 'outdoor-sun' ? undefined : s.where,
    sector: s.sector === 'construction' ? undefined : s.sector,
    new: s.usedToHeat === false ? '1' : undefined,
    warning: s.officialWarning,
    forecast: s.forecastHighC,
    draft: v.draft ? encodeDraft(v.draft) : undefined,
  }).flatMap(([k, x]) => (x === undefined ? [] : [`&${k}=${x}`]));
  return `#${where}/${v.date}/${v.column}${extra.join('')}`;
}

/** A number as people type it: Hindi digits, a decimal comma, spaces. NaN when it is not one. */
export function typedNumber(text: string): number {
  const plain = text
    .trim()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966))
    .replace('−', '-')
    .replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(plain) ? Number(plain) : Number.NaN;
}
