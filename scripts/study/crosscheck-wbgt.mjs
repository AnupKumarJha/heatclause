// The library's WBGT against the original Argonne program, on many random hours.
//
//   curl -o ~/argonne/wbgt.c https://raw.githubusercontent.com/mdljts/wbgt/master/src/wbgt.c.original
//   node scripts/study/crosscheck-wbgt.mjs ~/argonne/wbgt.c [cases]
//
// Needs a C compiler. The Argonne source is not copied into this repository; its licence is in NOTICE.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEstimator } from '../../src/core/estimator.ts';

const source = process.argv[2];
if (!source) throw new Error('Say where wbgt.c is. See the top of this file.');
const cases = Number(process.argv[3] ?? 100_000);

const work = mkdtempSync(join(tmpdir(), 'wbgt-'));
const binary = join(work, 'reference');
const object = join(work, 'wbgt.o');
const flags = ['-std=gnu89', '-w', '-O2'];
execFileSync('cc', [...flags, '-Dmain=argonne_main', '-x', 'c', '-c', resolve(source), '-o', object]);
execFileSync('cc', [
  ...flags,
  fileURLToPath(new URL('./argonne-driver.c', import.meta.url)),
  object,
  '-o',
  binary,
  '-lm',
]);

let seed = 20261224;
const random = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const uniform = (lo, hi, places) => Number((lo + (hi - lo) * random()).toFixed(places));
const rows = Array.from({ length: cases }, () => ({
  utc: Date.UTC(2017, 0, 1) + Math.floor(random() * 87_000) * 36e5,
  lat: uniform(-66, 66, 4),
  lon: uniform(-180, 180, 4),
  solarWm2: uniform(0, 1100, 0),
  pressureHpa: uniform(600, 1050, 1),
  airC: uniform(-10, 55, 1),
  rh: uniform(1, 100, 0),
  windMs: uniform(0, 20, 2),
}));

const input = rows
  .map((r) => {
    const d = new Date(r.utc);
    return [
      d.getUTCFullYear(),
      d.getUTCMonth() + 1,
      d.getUTCDate(),
      d.getUTCHours(),
      0,
      0,
      60,
      r.lat,
      r.lon,
      r.solarWm2,
      r.pressureHpa,
      r.airC,
      r.rh,
      r.windMs,
      10,
      -0.1,
      0,
    ].join(' ');
  })
  .join('\n');
const theirs = execFileSync(binary, { input: `${input}\n`, maxBuffer: 1 << 28 })
  .toString()
  .trim()
  .split('\n')
  .map((l) => l.split(' ').map(Number));
rmSync(work, { recursive: true, force: true });

const { model } = await createEstimator();
/** Dew point no higher than any that has been recorded, about 35 °C: the rest cannot happen. */
const possible = (r) => {
  const g = Math.log(r.rh / 100) + (17.625 * r.airC) / (243.04 + r.airC);
  return (243.04 * g) / (17.625 - g) <= 35;
};
const gaps = [];
let worstPossible = 0;
let onlyOne = 0;
let neither = 0;
rows.forEach((r, i) => {
  const [status, , , wbgt] = theirs[i];
  const ours = model({ lat: r.lat, lon: r.lon, zone: 'UTC' }, { ...r, from: 'estimate' });
  if (status === 0 && ours) {
    const gap = Math.abs(ours.wbgtC - wbgt);
    gaps.push(gap);
    if (possible(r)) worstPossible = Math.max(worstPossible, gap);
  } else if (status !== 0 && !ours) neither++;
  else onlyOne++;
});
gaps.sort((a, b) => a - b);
const at = (p) => gaps[Math.floor(p * (gaps.length - 1))].toFixed(5);
console.log(
  `${cases} random hours: ${gaps.length} compared, ${neither} where neither converges, ${onlyOne} where only one does`,
);
console.log(`gap in WBGT, °C: median ${at(0.5)}, 99.9th percentile ${at(0.999)}, largest ${at(1)}`);
console.log(`largest where the humidity could occur on Earth: ${worstPossible.toFixed(5)}`);
// The Argonne program stops iterating when two steps differ by under 0.02 K, so agreement closer than that is luck.
process.exitCode = gaps.at(-1) > 0.03 || onlyOne > cases / 1000 ? 1 : 0;
