// The error study for WBGT estimated from weather data. Prints the figures used in the code and the documents.
//
//   node scripts/study/wbgt-study.mjs pairs.json            print them
//   node scripts/study/wbgt-study.mjs pairs.json --write    also write data/study.json
//
// pairs.json is made by fetch-measured.py, fetch-model.py and pair.mjs. Japan's readings may not be passed on, so the
// file is never committed: only the statistics are.
import { readFileSync, writeFileSync } from 'node:fs';
import bands from '../../data/bands.json' with { type: 'json' };

const path = process.argv[2];
if (!path) throw new Error('Say where pairs.json is.');
const rows = JSON.parse(readFileSync(path, 'utf8')).filter((r) => r.A !== null);

const WIND = bands.wbgt_c.wind_m_s_upper;
const SUN = bands.wbgt_c.solar_w_m2_upper;
const cell = (r) => {
  if (r.x.S <= 0) return 'night';
  const w = WIND.findIndex((u) => u === null || r.x.W < u);
  const s = SUN.findIndex((u) => u === null || r.x.S <= u);
  return `${w},${s}`;
};
const quantile = (xs, p) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))];
/**
 * Round each percentile to 0.01, then outward to 0.1. A band always holds zero error, so that the estimate itself is
 * never outside its own range (this matters in one cell, light wind and the strongest sun, where the 5th percentile
 * is +0.7 °C).
 */
const hundredths = (x) => Math.round(x * 100);
const outward = ([lo, hi]) => [
  Math.min(0, Math.floor(hundredths(lo) / 10) / 10),
  Math.max(0, Math.ceil(hundredths(hi) / 10) / 10),
];

/** The 5th and 95th percentile of estimate minus meter, per cell, taking the outer of the countries named. */
function bandsFrom(countries, round = outward) {
  const table = {};
  for (const key of new Set(rows.map(cell))) {
    const each = countries.map((c) => rows.filter((r) => r.c === c && cell(r) === key).map((r) => r.A - r.o));
    table[key] = round([
      Math.min(...each.map((e) => quantile(e, 0.05))),
      Math.max(...each.map((e) => quantile(e, 0.95))),
    ]);
  }
  return table;
}
const band = (table, r) => table[cell(r)];
const inside = (table, set) =>
  set.filter((r) => r.A - r.o >= band(table, r)[0] && r.A - r.o <= band(table, r)[1]).length;
const percent = (a, b) => Math.round((1000 * a) / b) / 10;

const japan = rows.filter((r) => r.c === 'JP');
const singapore = rows.filter((r) => r.c === 'SG');
const pooled = bandsFrom(['JP', 'SG']);
// The out-of-country test uses the percentiles as they fall, without the outward rounding that would flatter it.
const japanOnly = bandsFrom(['JP'], (pair) => pair.map((x) => hundredths(x) / 100));

const windOnly = (r) => {
  if (r.x.S <= 0) return bands.wbgt_c.night;
  const [i, j] = cell(r).split(',').map(Number);
  return bands.wbgt_c.sunlit[i][j];
};
for (const r of rows) {
  const [lo, hi] = windOnly(r);
  if (Math.abs(band(pooled, r)[0] - lo) > 1e-9 || Math.abs(band(pooled, r)[1] - hi) > 1e-9)
    throw new Error(
      `data/bands.json differs from the study in cell ${cell(r)}: ${band(pooled, r)} against ${lo},${hi}`,
    );
}

/**
 * Bands by wind and sun alone fail at the top: from about 32 °C up, the meters stop following the estimate. So the lower
 * end of a range may not lie above the 5th percentile of what meters read when the estimate was 32 or more, taken for
 * each wind row and the lower of the two countries. The two breezy rows are pooled, having 3 such hours in the last.
 */
const HIGH = 32;
const lowerEnds = WIND.map((_, i) => {
  const row = Math.min(i, 2);
  const each = [japan, singapore].map((set) =>
    set
      .filter((r) => r.A >= HIGH && r.x.S > 0 && Math.min(Number(cell(r).split(',')[0]), 2) === row)
      .map((r) => r.o),
  );
  return Math.min(...each.map((os) => quantile(os, 0.05)));
});
if (String(lowerEnds) !== String(bands.wbgt_c.highest_lower_end_c))
  throw new Error(`data/bands.json differs from the study in highest_lower_end_c: ${lowerEnds}`);

/** The band as the library draws it (src/core/bands.ts). */
const shipped = (r) => {
  const [p05, p95] = windOnly(r);
  if (r.x.S <= 0) return [p05, p95];
  return [p05, Math.max(p95, r.A - lowerEnds[Number(cell(r).split(',')[0])])];
};
const insideShipped = (set) =>
  set.filter((r) => r.A - r.o >= shipped(r)[0] - 1e-9 && r.A - r.o <= shipped(r)[1] + 1e-9).length;

/** How often the meter lay under the range, by how high the estimate was. The figure that caught the fault above. */
const byEstimate = [28, 30, 32, 33, 34, 35].map((from, i, all) => {
  const to = all[i + 1] ?? Infinity;
  const share = (set, band) => {
    const here = set.filter((r) => r.A >= from && r.A < to);
    return percent(here.filter((r) => r.A - r.o > band(r)[1] + 1e-9).length, here.length);
  };
  return {
    from,
    hours: rows.filter((r) => r.A >= from && r.A < to).length,
    underRangePercent: { japan: share(japan, shipped), singapore: share(singapore, shipped) },
    underWindAndSunBandPercent: { japan: share(japan, windOnly), singapore: share(singapore, windOnly) },
  };
});

/** What the four states would have been worth, had the meter's reading been the truth. */
function states(limit) {
  const out = {
    limit,
    applied: 0,
    appliedWrong: 0,
    mayOver: 0,
    mayOverMet: 0,
    mayUnder: 0,
    not: 0,
    notWrong: 0,
  };
  const gaps = [];
  for (const r of rows) {
    const [p05, p95] = shipped(r);
    const met = r.o >= limit - 1e-9;
    if (r.A - p95 >= limit) {
      out.applied++;
      if (!met) out.appliedWrong++;
    } else if (r.A >= limit) {
      out.mayOver++;
      gaps.push(r.A - r.o);
      if (met) out.mayOverMet++;
    } else if (r.A - p05 >= limit) out.mayUnder++;
    else {
      out.not++;
      if (met) out.notWrong++;
    }
  }
  // Half of these estimates were at least this much hotter than the meter.
  out.mayOverMedianGap = Math.round(quantile(gaps, 0.5) * 10) / 10;
  return out;
}

const study = {
  made: 'node scripts/study/wbgt-study.mjs pairs.json --write',
  hours: { japan: japan.length, singapore: singapore.length, all: rows.length },
  stations: {
    japan: new Set(japan.map((r) => r.s)).size,
    singapore: new Set(singapore.map((r) => r.s)).size,
  },
  insideBandPercent: {
    japan: percent(insideShipped(japan), japan.length),
    singapore: percent(insideShipped(singapore), singapore.length),
    japanOnlyOnSingapore: percent(inside(japanOnly, singapore), singapore.length),
  },
  highest: Math.round(Math.max(...rows.map((r) => r.A)) * 10) / 10,
  highestWithBreeze: Math.round(Math.max(...rows.filter((r) => r.x.W >= 2.5).map((r) => r.A)) * 10) / 10,
  byEstimate,
  states: [28, 29, 30, 31, 32].map(states),
  japanOnlyBands: {
    night: japanOnly.night,
    sunlit: WIND.map((_, i) => SUN.map((_, j) => japanOnly[`${i},${j}`])),
  },
};
console.log(JSON.stringify(study, (k, v) => (k === 'japanOnlyBands' ? undefined : v), 1));
if (process.argv.includes('--write')) writeFileSync('data/study.json', `${JSON.stringify(study, null, 1)}\n`);
