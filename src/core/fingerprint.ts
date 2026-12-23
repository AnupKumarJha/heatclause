import type { DayResult } from './types.ts';

/** JSON with sorted keys and no missing values, so that equal inputs always give equal text. */
export function canonical(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(canonical).join(',')}]`;
  if (typeof x === 'object' && x !== null)
    return `{${Object.entries(x)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(',')}}`;
  return JSON.stringify(x);
}

/**
 * SHA-256 of everything the answer rests on: the rules, the law's date, the setting, the place, the day and every
 * reading. Two printed records with the same fingerprint were made from the same inputs. It proves nothing about
 * whether those inputs are true.
 */
export async function fingerprint(r: DayResult): Promise<string> {
  const { lat, lon, zone } = r.place;
  const text = canonical({
    rules: r.rulesVersion,
    lawAsOf: r.lawAsOf,
    setting: r.setting,
    place: { lat: lat.toFixed(4), lon: lon.toFixed(4), zone },
    date: r.date,
    readings: r.hours.flatMap((h) => h.readings),
  });
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
