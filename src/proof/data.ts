/** The reference tables in data/proof, read as they were saved. data/SOURCES.md says where each came from. */
import kma from '../../data/proof/kma-table.csv?raw';
import nws from '../../data/proof/nws-chart.csv?raw';
import reference from '../../data/proof/reference-wbgt.csv?raw';
import singapore from '../../data/proof/singapore-measured-wbgt.csv?raw';
import rh from '../../data/proof/thermofeel-rh.csv?raw';
import cases from '../../data/proof/thermofeel-testcases.csv?raw';
import wbt from '../../data/proof/thermofeel-wbt.csv?raw';
import type { Place, Reading } from '../core/index.ts';

const lines = (text: string) => text.trim().split(/\r?\n/);
const numbers = (line: string) => line.split(',').map(Number);

export interface ReferenceRow {
  set: string;
  place: Place;
  reading: Reading;
  wbgtC: number;
}

/** Hours run through the original Argonne program, with the inputs it was given. */
export const referenceRows = (): ReferenceRow[] =>
  lines(reference)
    .slice(1)
    .map((l) => {
      const [y, mo, d, h, lat, lon, solarWm2, pressureHpa, airC, rhPct, windMs, , , , wbgtC] = numbers(
        l.slice(l.indexOf(',') + 1),
      ) as number[] & { length: 15 };
      return {
        set: l.slice(0, l.indexOf(',')),
        place: { lat: lat as number, lon: lon as number, zone: 'UTC' },
        reading: {
          utc: Date.UTC(y as number, (mo as number) - 1, d, h),
          from: 'estimate',
          airC,
          rh: rhPct,
          windMs,
          solarWm2,
          pressureHpa,
        },
        wbgtC: wbgtC as number,
      };
    });

export interface MeasuredRow {
  place: Place;
  reading: Reading;
  measured: number;
}

/** Hourly meter readings from Singapore's weather service beside the weather model's values for the same hour. */
export function singaporeRows(): MeasuredRow[] {
  const all = lines(singapore);
  const stations = new Map<string, Place>();
  for (const l of all) {
    const [id, lat, lon] = l.startsWith('# S') ? l.slice(2).split(',') : [];
    if (id) stations.set(id, { lat: Number(lat), lon: Number(lon), zone: 'Asia/Singapore' });
  }
  return all
    .filter((l) => !l.startsWith('#') && !l.startsWith('station,'))
    .map((l) => {
      const [station, hour, airC, rhPct, pressureHpa, windMs, solarWm2, measured] = l.split(',');
      return {
        place: stations.get(station as string) as Place,
        reading: {
          utc: Date.parse(`${hour}:00Z`),
          from: 'estimate',
          airC: Number(airC),
          rh: Number(rhPct),
          pressureHpa: Number(pressureHpa),
          windMs: Number(windMs),
          solarWm2: Number(solarWm2),
        },
        measured: Number(measured),
      };
    });
}

export interface Cell {
  airF: number;
  rh: number;
  chartF: number;
}

/** The US National Weather Service's heat index chart. */
export const nwsChart = (): Cell[] =>
  lines(nws)
    .slice(1)
    .map((l) => {
      const [rhPct, airF, chartF] = numbers(l) as [number, number, number];
      return { rh: rhPct, airF, chartF };
    });

/** The Korean labour ministry's apparent temperature table: humidity down, air temperature across. */
export function kmaTable(): { airC: number; rh: number; value: number }[] {
  const [head, ...rows] = lines(kma);
  const air = numbers(head as string).slice(1);
  return rows.flatMap((l) => {
    const [rhPct, ...values] = numbers(l) as [number, ...number[]];
    return values.map((value, i) => ({ airC: air[i] as number, rh: rhPct, value }));
  });
}

/** Inputs and expected wet bulbs (kelvin) from thermofeel's own tests. */
export function thermofeelRows(): { airC: number; rh: number; wetBulbC: number }[] {
  const humid = lines(rh).map(Number);
  const expected = lines(wbt).map(Number);
  return lines(cases)
    .slice(1)
    .map((l, i) => ({
      airC: (numbers(l)[0] as number) - 273.15,
      rh: humid[i] as number,
      wetBulbC: (expected[i] as number) - 273.15,
    }));
}
