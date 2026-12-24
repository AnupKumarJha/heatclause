/** The physics, the measures and the sun, against the programs and tables that define them. */

import us from '../../data/proof/us-thresholds.json' with { type: 'json' };
import study from '../../data/study.json' with { type: 'json' };
import {
  heatIndexF,
  kmaApparentC,
  nioshLimitC,
  RULES,
  stullWetBulbC,
  sunPosition,
  wattsFromKcalPerHour,
  wbgtBand,
} from '../core/index.ts';
import {
  KMA_CELLS,
  type MeasuredRow,
  nwsChart,
  referenceRows,
  singaporeRows,
  thermofeelRows,
} from './data.ts';
import type { Check, Group } from './harness.ts';
import { estimator, exact, hourOf } from './run.ts';

const NIOSH = {
  title: 'NIOSH 2016-106, Occupational Exposure to Heat and Hot Environments',
  url: 'https://www.cdc.gov/niosh/docs/2016-106/pdfs/2016-106.pdf',
};
const niosh = (where: string) => ({ ...NIOSH, where });

const health: Group = {
  id: 'niosh',
  title: 'The NIOSH health limit',
  about: 'The line shown above the laws. It is a health recommendation, not law.',
  checks: [
    {
      id: 'H1',
      claim: "NIOSH's converted work rate: 300 kcal an hour is 348.9 W",
      source: niosh('page 4'),
      expected: 348.9,
      tolerance: 0.1,
      toleranceReason: 'the source prints one decimal',
      unit: 'W',
      run: () => wattsFromKcalPerHour(300),
    },
    {
      id: 'H2',
      claim: "NIOSH's own example for a worker used to the heat: 27.8 °C",
      source: niosh('page 4, worked example'),
      expected: 27.8,
      tolerance: 0.05,
      toleranceReason: 'the source prints one decimal',
      unit: '°C',
      knownDifference:
        'The equation NIOSH gives on page 93 for this limit returns 27.46 °C at 348.9 W. The example on page 4 was read off a chart. This tool uses the equation.',
      run: () => nioshLimitC(348.9, true),
    },
    {
      id: 'H3',
      claim: 'and for a worker new to the heat: 25 °C',
      source: niosh('page 4, worked example'),
      expected: 25,
      tolerance: 0.05,
      toleranceReason: 'the source prints a rounded number',
      unit: '°C',
      knownDifference: 'The equation on page 93 returns 24.05 °C. The example was read off a chart.',
      run: () => nioshLimitC(348.9, false),
    },
  ],
};

const ARGONNE = {
  title: "Argonne National Laboratory's WBGT program, wbgt.c version 1.1, compiled and run by us",
  url: 'https://raw.githubusercontent.com/mdljts/wbgt/master/src/wbgt.c.original',
};

/** The largest gap, in °C, between this library and the reference program over one set of hours. */
async function worst(set: string): Promise<number> {
  const model = (await estimator()).model;
  return Math.max(
    ...referenceRows()
      .filter((r) => r.set === set)
      .map((r) => Math.abs((model(r.place, r.reading)?.wbgtC ?? Number.NaN) - r.wbgtC)),
  );
}

type Table = typeof study.japanOnlyBands;
const bandFrom = (t: Table, windMs: number, solar: number) => {
  if (solar <= 0) return t.night as [number, number];
  const b = [1.5, 2.5, 4, Infinity].findIndex((u) => windMs < u);
  const s = [200, 500, 750, Infinity].findIndex((u) => solar <= u);
  return t.sunlit[b]?.[s] as [number, number];
};

/** The share of measured hours that fall inside a band drawn around the estimate, in percent to one decimal. */
async function covered(
  band: (row: MeasuredRow & { estimate: number }) => readonly [number, number],
): Promise<number> {
  const model = (await estimator()).model;
  const rows = singaporeRows();
  const inside = rows.filter((row) => {
    const estimate = model(row.place, row.reading)?.wbgtC ?? Number.NaN;
    const error = estimate - row.measured;
    const [p05, p95] = band({ ...row, estimate });
    return error >= p05 && error <= p95;
  });
  return Math.round((1000 * inside.length) / rows.length) / 10;
}

/** The share of readings under our range, in the hours whose estimate was `from` or more. */
async function underRange(from: number): Promise<number> {
  const model = (await estimator()).model;
  const high = singaporeRows().flatMap((row) => {
    const estimate = model(row.place, row.reading)?.wbgtC ?? Number.NaN;
    return estimate >= from ? [{ ...row, estimate }] : [];
  });
  const under = high.filter(({ reading, estimate, measured }) => {
    const [, p95] = wbgtBand(reading.windMs as number, reading.solarWm2 as number, estimate);
    return measured < estimate - p95 - 1e-9;
  });
  return Math.round((1000 * under.length) / high.length) / 10;
}

const NEA = {
  title: "Singapore's WBGT station readings (National Environment Agency, data.gov.sg)",
  where: '7,578 station hours, 08:00 to 17:59, April to July 2026',
  url: 'https://api-open.data.gov.sg/v2/real-time/api/weather?api=wbgt',
};

const wbgt: Group = {
  id: 'wbgt',
  title: 'WBGT from weather data',
  about:
    'The estimate is only as good as two things: the physics, checked here against the original program, and the weather model, checked against real meters.',
  checks: [
    {
      id: 'W1',
      claim: 'Our WBGT equals the reference program over 24 hours in Patna (largest gap)',
      source: { ...ARGONNE, where: '30 May 2024, 24 hours' },
      expected: 0,
      tolerance: 0.005,
      toleranceReason: 'the reference output is printed to four decimals; 0.00006 was seen',
      unit: '°C',
      run: () => worst('patna'),
    },
    {
      id: 'W2',
      claim: 'and over 400 random hours anywhere (largest gap)',
      source: { ...ARGONNE, where: '400 random inputs' },
      expected: 0,
      tolerance: 0.01,
      toleranceReason: 'single against double precision arithmetic; 0.00015 was seen',
      unit: '°C',
      run: () => worst('random'),
    },
    {
      id: 'A1',
      claim: 'About nine real Singapore meter readings in ten fall inside the error band we draw',
      source: NEA,
      expected: 90,
      tolerance: 2,
      toleranceReason: 'the band is made for about 90 %; the line set beforehand was at least 88 %',
      unit: '%',
      run: () =>
        covered((r) => wbgtBand(r.reading.windMs as number, r.reading.solarWm2 as number, r.estimate)),
    },
    {
      id: 'A3',
      claim: 'Where our estimate is 35 °C or more, about one meter in twenty reads under the range we draw',
      source: { ...NEA, where: 'the 58 of those hours with an estimate of 35 °C or more' },
      expected: 5,
      tolerance: 5,
      toleranceReason:
        'one hour of the 58 is 1.7 %; before the range widened with the estimate this was 29 %',
      unit: '%',
      run: () => underRange(35),
    },
    {
      id: 'A2',
      claim: 'A band made from Japan alone would hold as well in Singapore',
      source: NEA,
      expected: 90,
      tolerance: 2,
      toleranceReason: 'the same line as for the band we use',
      unit: '%',
      knownDifference:
        'It does worse. This is the honest figure for a country the band never saw: expect the true value outside the band more often than one hour in ten in an untested climate.',
      run: () =>
        covered((r) =>
          bandFrom(study.japanOnlyBands, r.reading.windMs as number, r.reading.solarWm2 as number),
        ),
    },
  ],
};

const KMA = {
  title: 'Korean labour ministry, apparent temperature table',
  url: 'https://www.moel.go.kr/local/jeonju/news/notice/noticeView.do?bbs_seq=20250701161',
};
const oneDecimal = (
  id: string,
  claim: string,
  where: string,
  expected: number,
  run: () => number,
): Check => ({
  id,
  claim,
  source: { ...KMA, where },
  expected,
  tolerance: 0.05,
  toleranceReason: 'the table prints one decimal',
  unit: '°C',
  run,
});
const STULL = {
  title: 'Stull, Wet-bulb temperature from relative humidity and air temperature (2011)',
  url: 'https://doi.org/10.1175/JAMC-D-11-0143.1',
};

const korean: Group = {
  id: 'apparent',
  title: 'Korean apparent temperature and wet bulb',
  about: "Korea's lines are written in this measure, which is built on Stull's wet-bulb formula.",
  checks: [
    oneDecimal('T1', 'Korean table: 33 °C at 55 % humidity', 'table row 55 %', 33, () =>
      kmaApparentC(33, 55),
    ),
    oneDecimal('T2', 'Korean table: 40 °C at 90 %', 'table row 90 %', 43.3, () => kmaApparentC(40, 90)),
    {
      ...oneDecimal(
        'T3',
        'Twelve cells from the corners, edges and middle of the Korean table (largest gap)',
        'the corners, edges and middle of the table',
        0,
        () => Math.max(...KMA_CELLS.map((c) => Math.abs(kmaApparentC(c.airC, c.rh) - c.value))),
      ),
      toleranceReason: 'the table prints one decimal',
    },
    {
      id: 'T4',
      claim: "Stull's worked value: 20 °C and 50 % give a wet bulb of 13.7 °C",
      source: { ...STULL, where: 'the worked example' },
      expected: 13.7,
      tolerance: 0.05,
      toleranceReason: 'the source prints one decimal',
      unit: '°C',
      run: () => stullWetBulbC(20, 50),
    },
    {
      id: 'T5',
      claim: "Our wet bulb equals ECMWF's thermofeel on its 50 test rows (largest gap)",
      source: {
        title: 'thermofeel test data',
        where: 'wbt.csv',
        url: 'https://github.com/ecmwf/thermofeel/tree/main/tests',
      },
      expected: 0,
      tolerance: 1e-6,
      toleranceReason: 'floating point; the two are the same formula written separately',
      unit: '°C',
      run: () => Math.max(...thermofeelRows().map((r) => Math.abs(stullWetBulbC(r.airC, r.rh) - r.wetBulbC))),
    },
  ],
};

const NWS = {
  title: 'US National Weather Service heat index chart',
  url: 'https://www.weather.gov/ama/heatindex',
};
const cell = (id: string, airF: number, rh: number, expected: number): Check => ({
  id,
  claim: `Heat index at ${airF} °F and ${rh} %: the chart says ${expected} °F`,
  source: { ...NWS, where: `chart, row ${rh} %, column ${airF} °F` },
  expected,
  tolerance: 0.5,
  toleranceReason: 'the chart prints whole degrees',
  unit: '°F',
  run: () => heatIndexF(airF, rh),
});

const heatIndex: Group = {
  id: 'heat-index',
  title: 'Heat index',
  about:
    "Oregon's lines are written in the heat index. The chart and the Weather Service's own equation do not agree everywhere.",
  checks: [
    cell('X1', 90, 50, 95),
    cell('X2', 100, 40, 109),
    cell('X3', 110, 40, 136),
    {
      id: 'X4',
      claim: 'All 135 cells of the chart come out the same after rounding (cells that do)',
      source: { ...NWS, where: 'whole chart' },
      expected: 135,
      unit: 'cells',
      knownDifference:
        "125 cells agree. Eight, at 80 to 86 °F and 90 % humidity or more, are printed without the Weather Service's own high-humidity adjustment. 90 °F at 45 % prints 93 where the equation gives 92.49, and at 70 % prints 105 where it gives 105.92. The largest gap is 2.3 °F. This tool follows the equation.",
      run: () => nwsChart().filter((c) => Math.round(heatIndexF(c.airF, c.rh)) === c.chartF).length,
    },
    {
      ...cell('X5', 80, 100, 87),
      knownDifference:
        "The Weather Service's own high-humidity adjustment gives 89.29 °F. The chart leaves it out.",
    },
  ],
};

const SPA = {
  title: 'Reda and Andreas, Solar Position Algorithm (NREL/TP-560-34302)',
  where: 'Table A5.1, page A-16: 17 October 2003, 19:30:30 UTC, 39.742476 N 105.1786 W',
  url: 'https://docs.nlr.gov/docs/fy08osti/34302.pdf',
};
const nrel = () => sunPosition(Date.UTC(2003, 9, 17, 19, 30, 30), 39.742476, -105.1786);

const sun: Group = {
  id: 'sun',
  title: 'The sun',
  about: 'The shadow at the top of the page is drawn from these two numbers.',
  checks: [
    {
      id: 'P1',
      claim: "The sun's height in the national laboratory's worked example (angle from overhead)",
      source: SPA,
      expected: 50.11162,
      tolerance: 0.03,
      toleranceReason: 'we leave out refraction by the air, worth 0.016° here',
      unit: '°',
      run: () => 90 - nrel().elevation,
    },
    {
      id: 'P2',
      claim: 'and its compass direction',
      source: SPA,
      expected: 194.34024,
      tolerance: 0.01,
      toleranceReason: 'the simpler NOAA equations against the full algorithm',
      unit: '°',
      run: () => nrel().azimuth,
    },
  ],
};

/** Whether our clause draws the line where the other rule set does, tried just under, at and just over it. */
function sameLine(t: (typeof us.thresholds)[number]): boolean {
  const above = t.comparison === 'above';
  const holds = (f: number) => {
    const held = t.metric === 'heatIndex' ? { heatIndexF: exact(f) } : { air: exact(((f - 32) * 5) / 9) };
    const law = hourOf(t.rule, held);
    return law.clauses.find((c) => c.clauseId === t.clause)?.state === 'applied';
  };
  const known = RULES.find((r) => r.id === t.rule)?.clauses.some((c) => c.id === t.clause) ?? false;
  return known && !holds(t.value - 0.01) && holds(t.value) === !above && holds(t.value + 0.01);
}

const independent: Group = {
  id: 'independent',
  title: 'Against an independent reading of the US rules',
  about:
    'blackglobe is an open rule set for US states, written by other people. Its lines and ours should be the same.',
  checks: [
    {
      id: 'B1',
      claim: 'Eleven US limits fall where an independent rule set puts them (limits that agree)',
      source: {
        title: 'blackglobe, packages/rules',
        where: 'California, Washington and Oregon rule data, commit 8d1806d',
        url: us.from,
      },
      expected: 11,
      unit: 'limits',
      run: () => us.thresholds.filter(sameLine).length,
    },
  ],
};

export const scienceGroups: Group[] = [health, wbgt, korean, heatIndex, sun, independent];
