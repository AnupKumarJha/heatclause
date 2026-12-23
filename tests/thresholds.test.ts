import { describe, expect, it } from 'vitest';
import type { Comparison, HourInput, Quantity, Setting } from '../src/core/index.ts';
import { DEFAULT_SETTING, evaluateTest, RULES, toC, toF } from '../src/core/index.ts';
import { comparisonsIn } from '../src/core/validate.ts';

const FIELD = {
  wbgt_c: 'wbgt',
  air_c: 'air',
  heat_index_f: 'heatIndexF',
  kma_apparent_c: 'kmaC',
  wet_bulb_c: 'wetBulb',
  globe_c: 'globe',
} as const;

/** The plain meaning of each comparison, written out separately from the engine. */
const holds = {
  gt: (x: number, l: number) => x > l,
  gte: (x: number, l: number) => x >= l,
  lt: (x: number, l: number) => x < l,
  lte: (x: number, l: number) => x <= l,
};

function hourWith(c: Comparison, inLawUnit: number, from: Quantity['from'], half = 0): [HourInput, Quantity] {
  const native = c.measure === 'heat_index_f' ? 'F' : 'C';
  const to = (x: number) => (native === c.unit ? x : native === 'C' ? toC(x) : toF(x));
  const q: Quantity = {
    value: to(inLawUnit),
    lo: to(inLawUnit - half),
    hi: to(inLawUnit + half),
    mean: to(inLawUnit),
    count: 1,
    from,
  };
  const h: HourInput = { clock: { date: '2026-07-01', hour: 13, minute: 0 }, readings: [], problems: [] };
  if (c.measure !== 'day_max_air_c') h[FIELD[c.measure]] = q;
  return [h, q];
}

const all = RULES.flatMap((r) =>
  r.clauses.flatMap((c) =>
    comparisonsIn(c.when).map((t) => [`${c.id} ${t.op} ${t.value} °${t.unit}`, t] as const),
  ),
);

describe('every number in every rule', () => {
  it('there are some', () => expect(all.length).toBeGreaterThan(35));

  it.each(all)('%s: a reading just below, at and just above', (_, t) => {
    for (const x of [t.value - 0.01, t.value, t.value + 0.01]) {
      const [h, q] = hourWith(t, x, 'meter');
      const setting: Setting = { ...DEFAULT_SETTING };
      // China's rule reads the forecast, which only a typed value can stand for.
      if (t.measure === 'day_max_air_c') setting.forecastHighC = q.value;
      const got = evaluateTest(t, h, setting, { max: q, complete: true });
      expect(got.state, `at ${x}`).toBe(holds[t.op](x, t.value) ? 'applied' : 'not');
    }
  });

  it.each(all)('%s: an estimate just below, at and just above says "may"', (_, t) => {
    for (const x of [t.value - 0.01, t.value, t.value + 0.01]) {
      const [h, q] = hourWith(t, x, 'estimate', 1);
      const got = evaluateTest(t, h, DEFAULT_SETTING, { max: q, complete: true });
      expect([got.state, got.lean], `at ${x}`).toEqual(['may', holds[t.op](x, t.value) ? 'over' : 'under']);
      expect(got.margin?.value).toBeCloseTo(t.op.startsWith('g') ? x - t.value : t.value - x, 9);
    }
  });

  it.each(all)('%s: an estimate far past the limit', (_, t) => {
    const past = t.op.startsWith('g') ? 5 : -5;
    const [h, q] = hourWith(t, t.value + past, 'estimate', 1);
    const got = evaluateTest(t, h, DEFAULT_SETTING, { max: q, complete: true });
    const celsius = t.unit === 'F' ? toC(t.value) : t.value;
    const capped =
      t.proxy !== undefined ||
      (t.op.startsWith('g') &&
        ((t.measure === 'wbgt_c' && celsius > 28) || (t.measure === 'air_c' && celsius > toC(100) + 1e-9)));
    expect([got.state, got.capped]).toEqual(capped ? ['may', true] : ['applied', false]);
  });
});

it('35.0 °C is exactly 95 °F and 32.2 °C is short of 90 °F', () => {
  const at = (airC: number, value: number) => {
    const t: Comparison = { measure: 'air_c', op: 'gte', value, unit: 'F', averaging: 'instant' };
    const q: Quantity = { value: airC, lo: airC, hi: airC, mean: airC, count: 1, from: 'meter' };
    const h: HourInput = {
      clock: { date: '2026-07-01', hour: 13, minute: 0 },
      readings: [],
      problems: [],
      air: q,
    };
    return evaluateTest(t, h, DEFAULT_SETTING, { max: q, complete: true }).state;
  };
  expect(at(35, 95)).toBe('applied');
  expect(at(32.2, 90)).toBe('not');
});
