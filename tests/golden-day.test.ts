import { describe, expect, it } from 'vitest';
import {
  countSeason,
  createEstimator,
  type DraftLine,
  draftRule,
  evaluateDay,
  RULES,
} from '../src/core/index.ts';
import { city, letter, read, referenceRows } from './helpers.ts';

const estimator = await createEstimator();
const golden = JSON.parse(read('tests/data/patna-2024-05-30.json')) as {
  hours: Record<string, number>[];
  rows: Record<string, string>;
};
const patna = city('patna');
const readings = referenceRows()
  .filter((r) => r.set === 'patna')
  .map((r) => r.reading);

/** Which clause and which law date each row of the prototype's answer belongs to. */
const ROWS: Record<string, [law: string, clause: string, lawAsOf: string]> = {
  'qa-4-9 WBGT>32.1': ['qa', 'qa-4-9', '2024-05-30'],
  'sg WBGT>=31': ['sg', 'sg-2026-drink', '2026-12-24'],
  'sg WBGT>=32': ['sg', 'sg-2023-10', '2024-05-30'],
  'sg WBGT>=33': ['sg', 'sg-2023-15', '2024-05-30'],
  'ca air>80F': ['us-ca', 'ca-d-1', '2024-05-30'],
  'ca air>=95F': ['us-ca', 'ca-e', '2024-05-30'],
  'wa air>=80F': ['us-wa', 'wa-09530', '2024-05-30'],
  'wa air>=90F': ['us-wa', 'wa-t2-90', '2024-05-30'],
  'wa air>=100F': ['us-wa', 'wa-t2-100', '2024-05-30'],
  'or HI>=80': ['us-or', 'or-4', '2024-05-30'],
  'or HI>=90': ['us-or', 'or-t1-90', '2024-05-30'],
  'or HI>=95': ['us-or', 'or-t2-95', '2024-05-30'],
  'or HI>=100': ['us-or', 'or-t1-100', '2024-05-30'],
  'or HI>=105': ['us-or', 'or-t2-105', '2024-05-30'],
  'kr AT>=31 (law began 2025-07-17)': ['kr', 'kr-560-2', '2026-12-24'],
  'kr AT>=33 (law began 2025-07-17)': ['kr', 'kr-560-3', '2026-12-24'],
  'jp hot place (law began 2025-06-01)': ['jp', 'jp-612-2-2026', '2026-12-24'],
  'niosh REL 415W >26.592': ['niosh', 'niosh-rel', '2024-05-30'],
};

const day = (lawAsOf: string, setting = {}) =>
  evaluateDay({
    place: patna.place,
    date: '2024-05-30',
    readings,
    rules: RULES,
    lawAsOf,
    setting,
    estimator,
  });

describe('Patna, 30 May 2024', () => {
  const byDate = new Map(['2024-05-30', '2026-12-24'].map((d) => [d, day(d)]));

  it.each(Object.entries(ROWS))('%s', (row, [law, clause, lawAsOf]) => {
    const r = byDate.get(lawAsOf);
    const found = law === 'niosh' ? r?.health : r?.laws.find((l) => l.law === law);
    const got = found?.hours
      .map((h) => letter(h.clauses.find((c) => c.clauseId === clause) as never))
      .join('');
    expect(got).toBe(golden.rows[row]);
  });

  it('covers every row of the prototype', () => {
    const rest = Object.keys(golden.rows).filter((r) => !(r in ROWS));
    expect(rest).toEqual(['niosh RAL 415W >22.986']);
    const fresh = day('2024-05-30', { usedToHeat: false }).health.hours;
    expect(fresh.map((h) => letter(h)).join('')).toBe(golden.rows['niosh RAL 415W >22.986']);
  });

  it('has the same quantities', () => {
    byDate.get('2024-05-30')?.hours.forEach((h, i) => {
      const g = golden.hours[i] as Record<string, number>;
      expect(h.clock).toEqual({ date: '2024-05-30', hour: i, minute: 30 });
      expect(h.air?.value).toBe(g.air_c);
      expect(h.wbgt?.value).toBeCloseTo(g.wbgt_c as number, 1);
      // The prototype drew the range from wind and sun alone. Its lower end has since been held down for high estimates.
      const wind = h.readings[0]?.windMs as number;
      const sunlit = (h.readings[0]?.solarWm2 as number) > 0;
      const highest = !sunlit ? 99 : wind < 1.5 ? 26.1 : wind < 2.5 ? 27.6 : 28.8;
      expect(h.wbgt?.lo).toBeCloseTo(Math.min(g.wbgt_lo as number, highest), 1);
      expect(h.wbgt?.hi).toBeCloseTo(g.wbgt_hi as number, 1);
      expect(h.heatIndexF?.value).toBeCloseTo(g.heat_index_f as number, 0);
      expect(h.kmaC?.value).toBeCloseTo(g.kma_c as number, 0);
    });
  });

  it('China answers "may" for all 24 hours, and says which tier leans which way', () => {
    const cn = byDate.get('2024-05-30')?.laws.find((l) => l.law === 'cn');
    for (const h of cn?.hours ?? []) {
      expect([h.state, h.lean, h.strongest]).toEqual(['may', 'over', 'cn-8-1']);
      const second = h.clauses.find((c) => c.clauseId === 'cn-8-2');
      expect([second?.state, second?.lean]).toEqual(['may', 'under']);
    }
    expect(cn?.hours).toHaveLength(24);
  });

  it('gives each law the status it had that day', () => {
    const laws = byDate.get('2024-05-30')?.laws.map((l) => `${l.law} ${l.version ?? l.startsOn} ${l.status}`);
    expect(laws).toEqual([
      'in in-1998 noNumber',
      'qa qa-2021 evaluated',
      'cn cn-2012 evaluated',
      'sg sg-2023 evaluated',
      'kr 2025-07-17 notRead',
      'jp 2025-06-01 notRead',
      'es es-2023 needsInput',
      'us-ca us-ca-2015 evaluated',
      'us-wa us-wa-2023 evaluated',
      'us-or us-or-2022 evaluated',
    ]);
  });

  it('answers 13:30 as the specification does', () => {
    const at13 = Object.fromEntries(
      byDate.get('2024-05-30')?.laws.map((l) => {
        const h = l.hours[13];
        return [l.law, h && `${h.state} ${h.strongest}${h.possible ? `, may ${h.possible}` : ''}`];
      }) ?? [],
    );
    expect(at13).toMatchObject({
      qa: 'may qa-4-9',
      cn: 'may cn-8-1',
      sg: 'applied sg-2023-drink, may sg-2023-10',
      'us-ca': 'applied ca-e',
      'us-wa': 'applied wa-t2-90, may wa-t2-100',
      'us-or': 'applied or-t1-100',
    });
  });
});

describe('the empty line over a season', () => {
  const line = (d: Partial<DraftLine>): DraftLine => ({
    measure: 'wbgt_c',
    op: 'gte',
    value: 32,
    unit: 'C',
    clock: { from: '00:00', to: '24:00' },
    season: { from: '03-01', to: '07-31' },
    duty: { kind: 'rest', minutes: 15, everyMinutes: 60 },
    ...d,
  });
  // Specification, section 11: hours applied, hours over, days either.
  it.each<[string, Partial<DraftLine>, number, number, number]>([
    ['WBGT reaches 32', {}, 0, 437, 84],
    ['WBGT above 32.1', { op: 'gt', value: 32.1 }, 0, 423, 82],
    ['air reaches 35', { measure: 'air_c', value: 35 }, 299, 359, 88],
    ['air reaches 37', { measure: 'air_c', value: 37 }, 132, 266, 62],
    ['heat index reaches 100', { measure: 'heat_index_f', value: 100, unit: 'F' }, 585, 505, 96],
    ['Korean temperature reaches 33', { measure: 'kma_apparent_c', value: 33 }, 472, 480, 101],
  ])('%s', (_, d, applied, over, days) => {
    const n = countSeason({
      place: patna.place,
      readings: patna.readings,
      rule: draftRule(line(d)),
      estimator,
    });
    expect(n.hours).toBe(3672);
    expect(Math.abs(n.applied.hours - applied), `applied ${n.applied.hours}`).toBeLessThanOrEqual(2);
    expect(Math.abs(n.over.hours - over), `over ${n.over.hours}`).toBeLessThanOrEqual(2);
    expect(n.appliedOrOver.days).toBe(days);
  });
});
