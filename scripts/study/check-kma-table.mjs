// Tries every cell of the Korean apparent temperature table against the library.
//
//   node scripts/study/check-kma-table.mjs TABLE.csv
//
// The table is printed in a notice of the Korean labour ministry (address in data/SOURCES.md). The page gives no licence,
// so it is not in this repository: copy it into a file with humidity down the side and air temperature across the top,
// the first line being "rh,28,29,...,40".
import { readFileSync } from 'node:fs';
import { kmaApparentC } from '../../src/core/quantities.ts';

const path = process.argv[2];
if (!path) throw new Error('Say where your copy of the table is.');
const [head, ...rows] = readFileSync(path, 'utf8')
  .trim()
  .split(/\r?\n/)
  .map((line) => line.split(',').map(Number));
const gaps = rows.flatMap(([rh, ...values]) =>
  values.map((value, i) => Math.abs(kmaApparentC(head[i + 1], rh) - value)),
);
console.log(
  `${gaps.length} cells, ${gaps.filter((g) => g <= 0.05).length} equal to the decimal printed, largest gap ${Math.max(...gaps).toFixed(5)} °C`,
);
