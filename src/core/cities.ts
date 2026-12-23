import index from '../../data/cities/index.json' with { type: 'json' };
import type { Bi, Place, Reading } from './types.ts';

export interface City {
  id: string;
  name: Bi;
  country: Bi;
  place: Place;
  /** First and last local day held. */
  from: string;
  to: string;
}

/** The bundled seasons. Load `data/cities/<id>.json` and pass it to unpackCity for the weather. */
export const CITIES: City[] = index;

/** A season in the space of a small picture: whole numbers, each the change from the hour before. */
export interface PackedCity {
  id: string;
  /** The first hour, UTC. */
  start: string;
  hours: number;
  /** Tenths of a degree. */
  air: number[];
  rh: number[];
  pressure: number[];
  /** Tenths of a metre a second. */
  wind: number[];
  solar: number[];
}

const running = (deltas: number[]) => {
  let sum = 0;
  return deltas.map((d) => {
    sum += d;
    return sum;
  });
};

export function unpackCity(p: PackedCity): Reading[] {
  const [air, rh, pressure, wind, solar] = [p.air, p.rh, p.pressure, p.wind, p.solar].map(running) as [
    number[],
    number[],
    number[],
    number[],
    number[],
  ];
  const start = Date.parse(p.start);
  return Array.from({ length: p.hours }, (_, i) => ({
    utc: start + i * 36e5,
    airC: (air[i] as number) / 10,
    rh: rh[i] as number,
    pressureHpa: pressure[i] as number,
    windMs: (wind[i] as number) / 10,
    solarWm2: solar[i] as number,
    from: 'estimate',
  }));
}
