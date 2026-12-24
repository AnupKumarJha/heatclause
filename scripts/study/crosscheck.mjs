// Random meter readings through the whole library, one JSON line a case, for crosscheck.py to work out again.
//
//   node scripts/study/crosscheck.mjs [cases] | python3 -I scripts/study/crosscheck.py
//
// The two halves share no code: this one asks the library, the Python one derives each answer from the rules' words.
import { createEstimator, evaluateDay, RULES, stullWetBulbC } from '../../src/core/index.ts';

const cases = Number(process.argv[2] ?? 20_000);
let seed = 20261224;
const random = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const pick = (xs) => xs[Math.floor(random() * xs.length)];

/** Half the values sit on or just beside a line some rule draws, where mistakes live. */
const near = (lines, lo, hi) =>
  Math.round((random() < 0.5 ? pick(lines) + pick([-0.01, 0, 0.01]) : lo + random() * (hi - lo)) * 100) / 100;
const F = (f) => ((f - 32) * 5) / 9;

const estimator = await createEstimator();
for (let i = 0; i < cases; i++) {
  const date = new Date(Date.UTC(2021, 0, 1) + Math.floor(random() * 2190) * 864e5)
    .toISOString()
    .slice(0, 10);
  const hour = Math.floor(random() * 24);
  const setting = {
    where: random() < 0.25 ? 'indoor' : 'outdoor-sun',
    work: pick(['light', 'moderate', 'heavy', 'very-heavy']),
    sector: pick(['construction', 'agriculture', 'other']),
    usedToHeat: random() < 0.5,
    longWork: random() < 0.8,
    officialWarning: pick([undefined, 'none', 'yellow', 'orange', 'red']),
    forecastHighC: random() < 0.6 ? near([35, 37, 40], 25, 46) : undefined,
    outsideShadeWetBulbC: near([27], 22, 31),
  };
  const air = near([30, 31, 34, 34.5, 35, 37, 40, 44, 45, 47, F(80), F(90), F(95), F(100)], 20, 49);
  // A WBGT that the air's own heat and humidity rule out is refused by the library, so it cannot be compared.
  let wbgtC;
  let rh;
  do {
    wbgtC = Math.min(near([21.6, 24.97, 25.47, 28, 30.84, 31, 32, 32.1, 33], 15, 38), air + 5);
    rh = Math.round(random() * 100);
  } while (rh >= 5 && rh <= 99 && wbgtC < 0.7 * stullWetBulbC(air, rh) + 0.3 * air - 3);
  const reading = {
    utc: Date.parse(`${date}T${String(hour).padStart(2, '0')}:00Z`),
    from: 'meter',
    airC: air,
    rh,
    wbgtC,
    wetBulbC: near([27.5, 28, 28.5, 29, 30], 20, 33),
  };
  if (random() < 0.5) reading.globeC = near([35, 40, 45], 25, 55);
  const r = evaluateDay({
    // A zone with no clock changes and no half hours: time handling has its own tests.
    place: { lat: 25, lon: 0, zone: 'UTC' },
    date,
    readings: [reading],
    setting,
    rules: RULES,
    estimator,
  });
  const answer = (law) => {
    const h = law.hours[hour];
    if (!h) return [law.status];
    const rule = RULES.find((v) => v.id === law.version);
    const duty = rule.clauses.find((c) => c.id === h.strongest)?.duty;
    return [law.status, h.state, duty?.kind ?? null, duty?.minutes ?? null, duty?.everyMinutes ?? null];
  };
  const laws = Object.fromEntries([...r.laws, r.health].map((law) => [law.law, answer(law)]));
  process.stdout.write(`${JSON.stringify({ date, hour, setting, reading, laws })}\n`);
}
