import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Comparison, HourInput, Quantity, Setting, Test, Where } from '../src/core/index.ts';
import {
  compareRange,
  DEFAULT_SETTING,
  evaluateHour,
  evaluateTest,
  RULES,
  stateRank,
} from '../src/core/index.ts';

const LIMITS = [26, 28, 30, 31, 32, 32.1, 33, 35];
type Field = 'wbgt' | 'air' | 'kmaC';
const MEASURE = { wbgt: 'wbgt_c', air: 'air_c', kmaC: 'kma_apparent_c' } as const;
const FIELDS = Object.keys(MEASURE) as Field[];

const comparison = fc.record({
  measure: fc.constantFrom(...Object.values(MEASURE)),
  op: fc.constantFrom('gt', 'gte', 'lt', 'lte'),
  value: fc.constantFrom(...LIMITS),
  unit: fc.constant('C'),
  averaging: fc.constant('instant'),
}) as fc.Arbitrary<Comparison>;

const { tree } = fc.letrec<{ tree: Test }>((tie) => ({
  tree: fc.oneof(
    { maxDepth: 3, withCrossShrink: true },
    comparison,
    fc.record({ all: fc.array(tie('tree'), { minLength: 1, maxLength: 3 }) }),
    fc.record({ any: fc.array(tie('tree'), { minLength: 1, maxLength: 3 }) }),
    fc.record({
      setting: fc.record({ where: fc.constantFrom<Where[]>(['outdoor-sun'], ['indoor']) }),
    }) as fc.Arbitrary<Test>,
    fc.record({ clock: fc.constantFrom({ from: '10:00', to: '15:30' }, { from: '22:00', to: '06:00' }) }),
    fc.record({
      given: fc.constant('official_warning'),
      in: fc.constant<('orange' | 'red')[]>(['orange', 'red']),
    }) as fc.Arbitrary<Test>,
  ),
}));

const quantity = (from: Quantity['from']) =>
  fc
    .record({
      value: fc.integer({ min: 240, max: 380 }),
      down: fc.integer({ min: 0, max: 40 }),
      up: fc.integer({ min: 0, max: 40 }),
    })
    .map(({ value, down, up }): Quantity => {
      const v = value / 10;
      return { value: v, lo: v - down / 10, hi: v + up / 10, mean: v, count: 1, from };
    });
const hour = (from: Quantity['from']): fc.Arbitrary<HourInput> =>
  fc.record({
    clock: fc.record({
      date: fc.constant('2026-07-01'),
      hour: fc.integer({ min: 0, max: 23 }),
      minute: fc.constant(0),
    }),
    readings: fc.constant([]),
    problems: fc.constant([]),
    wbgt: fc.option(quantity(from), { nil: undefined }),
    air: fc.option(quantity(from), { nil: undefined }),
    kmaC: fc.option(quantity(from), { nil: undefined }),
  });
const setting: fc.Arbitrary<Setting> = fc.record({
  where: fc.constantFrom('outdoor-sun', 'indoor'),
  work: fc.constantFrom('light', 'moderate', 'heavy', 'very-heavy'),
  sector: fc.constantFrom('construction', 'agriculture', 'other'),
  usedToHeat: fc.boolean(),
  longWork: fc.boolean(),
  officialWarning: fc.constantFrom(undefined, 'none', 'yellow', 'orange', 'red'),
});

const DAY = { complete: true };

/** What the condition says in one definite world. Written apart from the engine, with ordinary true and false. */
function truth(t: Test, w: Record<Field, number>, h: HourInput, s: Setting, warned: boolean): boolean {
  if ('all' in t) return t.all.every((x) => truth(x, w, h, s, warned));
  if ('any' in t) return t.any.some((x) => truth(x, w, h, s, warned));
  if ('measure' in t) {
    const x = w[FIELDS.find((f) => MEASURE[f] === t.measure) as Field];
    return { gt: x > t.value, gte: x >= t.value, lt: x < t.value, lte: x <= t.value }[t.op];
  }
  if ('clock' in t)
    return t.clock.from === '10:00'
      ? h.clock.hour >= 10 && h.clock.hour <= 15
      : h.clock.hour >= 22 || h.clock.hour < 6;
  if ('setting' in t) return t.setting.where?.includes(s.where) ?? true;
  return warned;
}

/** Definite worlds that fit what is known: both ends of every range and every point where an answer could flip. */
function worlds(h: HourInput): Record<Field, number>[] {
  const options = FIELDS.map((f) => {
    const q = h[f];
    const [lo, hi] = q ? [q.lo, q.hi] : [-50, 90];
    const near = LIMITS.flatMap((l) => [l - 0.001, l, l + 0.001]);
    // Subtraction leaves dust in the 15th decimal, which the engine treats as nothing. The oracle does the same.
    return [
      ...new Set([lo, hi, ...near.filter((x) => x > lo && x < hi)].map((x) => Math.round(x * 1e6) / 1e6)),
    ];
  });
  const [a, b, c] = options as [number[], number[], number[]];
  return a.flatMap((wbgt) => b.flatMap((air) => c.map((kmaC) => ({ wbgt, air, kmaC }))));
}

describe('certainty', () => {
  it('"applied" is true and "not" is false in every world that fits the evidence', () => {
    fc.assert(
      fc.property(tree, fc.oneof(hour('meter'), hour('estimate')), setting, (t, h, s) => {
        const { state } = evaluateTest(t, h, s, DAY);
        if (state !== 'applied' && state !== 'not') return;
        const warnings =
          s.officialWarning === undefined ? [true, false] : [['orange', 'red'].includes(s.officialWarning)];
        const fits = worlds(h).every((w) =>
          warnings.every((warned) => truth(t, w, h, s, warned) === (state === 'applied')),
        );
        expect(fits).toBe(true);
      }),
      { numRuns: 3000 },
    );
  });

  it('a wider range never makes a "may" certain', () => {
    fc.assert(
      fc.property(tree, hour('meter'), setting, fc.integer({ min: 0, max: 30 }), (t, h, s, extra) => {
        const wide = { ...h };
        for (const f of FIELDS) {
          const q = h[f];
          if (q) wide[f] = { ...q, lo: q.lo - extra / 10, hi: q.hi + extra / 10 };
        }
        const [a, b] = [evaluateTest(t, h, s, DAY).state, evaluateTest(t, wide, s, DAY).state];
        if (a === 'may') expect(b).toBe('may');
        if (b === 'applied' || b === 'not') expect(a).toBe(b);
      }),
      { numRuns: 2000 },
    );
  });

  it('taking a reading away never yields "not" where it was not already "not"', () => {
    fc.assert(
      fc.property(tree, hour('estimate'), setting, fc.constantFrom(...FIELDS), (t, h, s, f) => {
        const before = evaluateTest(t, h, s, DAY).state;
        const after = evaluateTest(t, { ...h, [f]: undefined }, s, DAY).state;
        if (after === 'not') expect(before).toBe('not');
        if (after === 'applied') expect(before).toBe('applied');
      }),
      { numRuns: 2000 },
    );
  });

  it('compareRange agrees with checking the two ends by hand', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 500 }),
        fc.integer({ min: 0, max: 50 }),
        fc.integer({ min: 0, max: 50 }),
        (v, d, u) => {
          const q = { value: v, lo: v - d, hi: v + u };
          const { state } = compareRange('gte', q, 250);
          expect(state).toBe(q.lo >= 250 ? 'applied' : q.hi >= 250 ? 'may' : 'not');
        },
      ),
    );
  });
});

describe('heat only adds duties', () => {
  // China's middle tiers and nothing else have an upper end, where a hotter day moves to a stronger duty.
  const rules = RULES.filter((r) => r.law !== 'in-ga');
  it('raising every temperature never lowers a law’s answer', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...rules),
        fc.record({ wbgt: quantity('estimate'), air: quantity('estimate'), kmaC: quantity('estimate') }),
        setting,
        fc.integer({ min: 1, max: 100 }),
        (rule, q, s, up) => {
          const at = (add: number) => {
            const shift = (x: Quantity, k = 1): Quantity => ({
              ...x,
              value: x.value + add * k,
              lo: x.lo + add * k,
              hi: x.hi + add * k,
              mean: x.mean + add * k,
            });
            const f = (x: Quantity): Quantity => ({
              ...x,
              value: x.value * 1.8 + 32,
              lo: x.lo * 1.8 + 32,
              hi: x.hi * 1.8 + 32,
              mean: x.mean * 1.8 + 32,
            });
            const h: HourInput = {
              clock: { date: '2026-07-01', hour: 13, minute: 0 },
              readings: [],
              problems: [],
              wbgt: shift(q.wbgt),
              air: shift(q.air),
              kmaC: shift(q.kmaC),
              heatIndexF: f(shift(q.air)),
            };
            return evaluateHour(rule, h, s, { max: shift(q.air), complete: true }).state;
          };
          expect(stateRank(at(up / 10))).toBeGreaterThanOrEqual(stateRank(at(0)));
        },
      ),
      { numRuns: 4000 },
    );
  });

  it('no estimate says "applied" above a tested level', () => {
    fc.assert(
      fc.property(
        hour('estimate'),
        fc.constantFrom(...LIMITS.filter((l) => l > 28)),
        fc.constantFrom('gt', 'gte'),
        (h, value, op) => {
          const t: Comparison = { measure: 'wbgt_c', op: op as 'gt', value, unit: 'C', averaging: 'instant' };
          expect(evaluateTest(t, h, DEFAULT_SETTING, DAY).state).not.toBe('applied');
        },
      ),
    );
  });
});
