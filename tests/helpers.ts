import { readFileSync } from 'node:fs';
import type { Reading } from '../src/core/index.ts';
import { CITIES, type City, unpackCity } from '../src/core/index.ts';

export const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

export function city(id: string): City & { readings: Reading[] } {
  const c = CITIES.find((x) => x.id === id) as City;
  return { ...c, readings: unpackCity(JSON.parse(read(`data/cities/${id}.json`))) };
}

export interface ReferenceRow {
  set: string;
  lat: number;
  lon: number;
  reading: Reading;
  globeC: number;
  wetBulbC: number;
  wbgtC: number;
}

/** Hours run through the original Argonne program, with the inputs it was given. */
export function referenceRows(): ReferenceRow[] {
  const [, ...lines] = read('data/proof/reference-wbgt.csv').trim().split('\n');
  return lines.map((l) => {
    const [set, ...n] = l.split(',');
    const [y, mo, d, h, lat, lon, solarWm2, pressureHpa, airC, rh, windMs, , globeC, wetBulbC, wbgtC] = n.map(
      Number,
    ) as number[] & { length: 15 };
    return {
      set: set as string,
      lat: lat as number,
      lon: lon as number,
      reading: {
        utc: Date.UTC(y as number, (mo as number) - 1, d, h),
        from: 'estimate',
        airC,
        rh,
        windMs,
        solarWm2,
        pressureHpa,
      },
      globeC: globeC as number,
      wetBulbC: wetBulbC as number,
      wbgtC: wbgtC as number,
    };
  });
}

/** One letter an hour, as in the golden file: applied, over, under, not, unknown. */
export const letter = (h: { state: string; lean?: string }): string =>
  h.state === 'applied'
    ? 'A'
    : h.state === 'not'
      ? '.'
      : h.state === 'unknown'
        ? '?'
        : h.lean === 'over'
          ? 'O'
          : 'u';
