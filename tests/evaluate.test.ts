import { describe, expect, it } from 'vitest';
import type { DayResult, HourInput, Reading, RuleVersion, Setting } from '../src/core/index.ts';
import {
  breaksMeet,
  createEstimator,
  DEFAULT_SETTING,
  evaluateDay,
  evaluateHour,
  fingerprint,
  plansAt,
  RULES,
  versionOn,
  wbgtBand,
} from '../src/core/index.ts';
import { city } from './helpers.ts';

const estimator = await createEstimator();
const HOUR = 36e5;
const patna = { lat: 25.5941, lon: 85.1376, zone: 'Asia/Kolkata', homeLaw: 'in' };
const doha = { lat: 25.2854, lon: 51.531, zone: 'Asia/Qatar', homeLaw: 'qa' };

const evaluate = (
  date: string,
  readings: Reading[],
  setting: Partial<Setting> = {},
  place = doha,
  lawAsOf?: string,
) => evaluateDay({ place, date, readings, setting, rules: RULES, lawAsOf, estimator });
const meterAt = (iso: string, r: Partial<Reading>): Reading => ({
  utc: Date.parse(iso),
  from: 'meter',
  ...r,
});
const law = (r: DayResult, id: string) => r.laws.find((l) => l.law === id);
const fullDay = (date: string, f: (hour: number) => Partial<Reading>, offset = 3): Reading[] =>
  Array.from({ length: 24 }, (_, h) => ({
    utc: Date.parse(`${date}T00:00Z`) + (h - offset) * HOUR,
    from: 'estimate' as const,
    rh: 30,
    windMs: 3,
    solarWm2: 0,
    pressureHpa: 1000,
    ...f(h),
  }));

describe('dates', () => {
  it.each([
    ['in', '2026-05-07', 'in-1998'],
    ['in', '2026-05-08', 'in-2026'],
    ['qa', '2021-05-26', undefined],
    ['qa', '2021-05-27', 'qa-2021'],
    ['cn', '2012-06-28', undefined],
    ['cn', '2012-06-29', 'cn-2012'],
    ['sg', '2023-10-23', undefined],
    ['sg', '2023-10-24', 'sg-2023'],
    ['sg', '2024-09-05', 'sg-2023'],
    ['sg', '2024-09-06', 'sg-2024'],
    ['sg', '2026-11-30', 'sg-2024'],
    ['sg', '2026-12-01', 'sg-2026'],
    ['kr', '2025-07-16', undefined],
    ['kr', '2025-07-17', 'kr-2025'],
    ['jp', '2025-05-31', undefined],
    ['jp', '2025-06-01', 'jp-2025'],
    ['jp', '2026-03-31', 'jp-2025'],
    ['jp', '2026-04-01', 'jp-2026'],
    ['es', '2023-05-12', undefined],
    ['es', '2023-05-13', 'es-2023'],
    ['us-wa', '2023-07-16', undefined],
    ['us-wa', '2023-07-17', 'us-wa-2023'],
    ['us-or', '2022-06-14', undefined],
    ['us-or', '2022-06-15', 'us-or-2022'],
  ])('%s on %s is %s', (id, date, version) => expect(versionOn(RULES, id, date)?.id).toBe(version));

  it('the weather and the law can come from different days', () => {
    const r = evaluate('2024-05-30', [], {}, patna, '2026-12-24');
    expect(r.date).toBe('2024-05-30');
    expect(law(r, 'kr')?.version).toBe('kr-2025');
    expect(law(r, 'in')?.version).toBe('in-2026');
  });
});

describe('Qatar’s midday ban needs no reading', () => {
  const ban = (date: string) =>
    law(evaluate(date, []), 'qa')?.hours.map((h) => h.clauses.find((c) => c.clauseId === 'qa-2'));
  it('runs from 1 June to 15 September, 10:00 to 15:30', () => {
    for (const [date, on] of [
      ['2026-05-31', 0],
      ['2026-06-01', 6],
      ['2026-09-15', 6],
      ['2026-09-16', 0],
    ] as const)
      expect(ban(date)?.filter((c) => c?.state === 'applied').length, date).toBe(on);
    expect(ban('2026-07-01')?.[15]?.part).toEqual({ from: '15:00', to: '15:30' });
    expect(ban('2026-07-01')?.[14]?.part).toBeUndefined();
  });
  it('answers for the law even when the heat is unknown, and does not reach indoors', () => {
    const hours = law(evaluate('2026-07-01', []), 'qa')?.hours;
    expect(hours?.[12]).toMatchObject({ state: 'applied', strongest: 'qa-2' });
    expect(hours?.[9]).toMatchObject({ state: 'unknown', strongest: null });
    expect(law(evaluate('2026-07-01', [], { where: 'indoor' }), 'qa')?.hours[12]?.state).toBe('unknown');
  });
});

describe('China’s day rule', () => {
  const states = (r: DayResult) => [...new Set(law(r, 'cn')?.hours.map((h) => h.state))];
  it('is "not" on a cool day, and "cannot say" when the afternoon is missing', () => {
    const cool = fullDay('2026-07-01', () => ({ airC: 25 }));
    expect(states(evaluate('2026-07-01', cool))).toEqual(['not']);
    expect(states(evaluate('2026-07-01', cool.slice(0, 12)))).toEqual(['unknown']);
    expect(states(evaluate('2026-07-01', []))).toEqual(['unknown']);
  });
  it('a typed forecast decides it, without any reading', () => {
    const r = law(evaluate('2026-07-01', [], { forecastHighC: 38 }), 'cn');
    expect(r?.hours.every((h) => h.state === 'applied' && h.strongest === 'cn-8-2')).toBe(true);
  });
  it('a missing hour does not weaken an answer that is already "may"', () => {
    const hot = fullDay('2026-07-01', () => ({ airC: 39 })).slice(0, 20);
    expect(states(evaluate('2026-07-01', hot))).toEqual(['may']);
  });
});

describe('a meter', () => {
  const hot = fullDay('2026-05-20', () => ({ airC: 42, solarWm2: 800, windMs: 1 }));
  const at13 = (r: Partial<Reading>, setting = {}) =>
    law(evaluate('2026-05-20', [...hot, meterAt('2026-05-20T10:15Z', r)], setting), 'qa')?.hours[13];

  it('outranks the estimate in its own hour only', () => {
    expect(at13({ wbgtC: 28 })).toMatchObject({ state: 'not' });
    expect(at13({ wbgtC: 33 })).toMatchObject({ state: 'applied', strongest: 'qa-4-9' });
    expect(law(evaluate('2026-05-20', hot), 'qa')?.hours[13]).toMatchObject({ state: 'may', lean: 'over' });
  });
  it('is taken as read, or within the accuracy typed', () => {
    expect(at13({ wbgtC: 32.1 })?.state).toBe('not');
    expect(at13({ wbgtC: 32.0, accuracyC: 0.5 })).toMatchObject({ state: 'may', lean: 'under' });
    expect(at13({ wbgtC: 32.7, accuracyC: 0.5 })?.state).toBe('applied');
  });
  it('several readings: the highest for a limit at any moment, the mean for an hourly one', () => {
    const r = evaluate('2026-05-20', [
      meterAt('2026-05-20T10:00Z', { wbgtC: 33 }),
      meterAt('2026-05-20T10:20Z', { wbgtC: 24 }),
      meterAt('2026-05-20T10:40Z', { wbgtC: 21 }),
    ]);
    expect(law(r, 'qa')?.hours[13]?.state).toBe('applied');
    expect(r.hours[13]?.wbgt).toMatchObject({ value: 33, mean: 26, count: 3 });
    expect(r.health.hours[13]?.state).toBe('not');
  });
  it('works WBGT out from its parts, outdoors and indoors', () => {
    const parts = { wetBulbC: 27, globeC: 45, airC: 35 };
    expect(evaluate('2026-05-20', [meterAt('2026-05-20T10:00Z', parts)]).hours[13]?.wbgt?.value).toBeCloseTo(
      31.4,
      9,
    );
    const inside = evaluate('2026-05-20', [meterAt('2026-05-20T10:00Z', parts)], { where: 'indoor' });
    expect(inside.hours[13]?.wbgt?.value).toBeCloseTo(32.4, 9);
  });
  it('that contradicts itself gives "cannot say", and the estimate does not step in', () => {
    const r = evaluate('2026-05-20', [...hot, meterAt('2026-05-20T10:00Z', { wbgtC: 41, airC: 35 })]);
    expect(r.hours[13]?.wbgt).toBeUndefined();
    expect(law(r, 'qa')?.hours[13]?.clauses[0]).toMatchObject({
      state: 'unknown',
      reasons: ['CONTRADICTION'],
    });
    expect(r.hours[13]?.problems[0]?.detail).toMatch(/41\.0 °C is more than 5 °C above/);
  });
  it('is refused when it is lower than the air allows, so that a mislabelled column cannot look like a quiet hour', () => {
    const at = (r: Partial<Reading>) =>
      evaluate('2026-05-20', [...hot, meterAt('2026-05-20T10:00Z', { airC: 47, rh: 77, ...r })]);
    const low = at({ wbgtC: 27 });
    expect(low.hours[13]?.wbgt).toBeUndefined();
    expect(law(low, 'qa')?.hours[13]).toMatchObject({ state: 'unknown' });
    expect(law(low, 'qa')?.hours[13]?.clauses[0]?.reasons).toEqual(['CONTRADICTION']);
    expect(low.hours[13]?.problems[0]?.detail).toMatch(
      /27\.0 °C is too low for air at 47 °C and 77 % humidity/,
    );
    // The same air with a reading it allows, and dry air with a low one, both stand.
    expect(at({ wbgtC: 43 }).hours[13]?.wbgt?.value).toBe(43);
    expect(at({ wbgtC: 30, rh: 15 }).hours[13]?.wbgt?.value).toBe(30);
  });
  it('out of range is named and never clipped', () => {
    const r = evaluate('2026-05-20', [meterAt('2026-05-20T10:00Z', { wbgtC: 91 })]);
    expect(law(r, 'qa')?.hours[13]?.clauses[0]).toMatchObject({
      state: 'unknown',
      reasons: ['OUT_OF_RANGE'],
    });
    expect(r.hours[13]?.problems[0]?.detail).toMatch(/WBGT 91 °C is outside -10 to 50/);
  });
});

describe('missing and failing input', () => {
  it('no humidity leaves the air-temperature laws working', () => {
    const dry = fullDay('2026-05-20', () => ({ airC: 42, rh: undefined }));
    const r = evaluate('2026-05-20', dry);
    expect(law(r, 'us-wa')?.hours[13]?.state).toBe('applied');
    expect(law(r, 'us-or')?.hours[13]?.clauses[0]?.reasons).toEqual(['NO_HUMIDITY']);
    expect(law(r, 'qa')?.hours[13]?.clauses[0]?.reasons).toEqual(['NO_WBGT']);
  });
  it('a model that does not converge is "cannot say", not "not"', () => {
    // 60 °C, 100 % and a gale: inside every accepted range, and the kernel answers with status -1.
    const odd = fullDay('2026-05-20', () => ({ airC: 60, rh: 100, windMs: 32.4, pressureHpa: 1100 }));
    const r = evaluate('2026-05-20', odd);
    expect(r.hours[13]?.wbgt).toBeUndefined();
    expect(law(r, 'qa')?.hours[13]).toMatchObject({ state: 'unknown' });
    expect(law(r, 'qa')?.hours[13]?.clauses[0]?.reasons).toEqual(['MODEL_NOT_CONVERGED']);
  });
  it('indoors the weather outside is not used', () => {
    const r = evaluate(
      '2026-05-20',
      fullDay('2026-05-20', () => ({ airC: 42 })),
      { where: 'indoor' },
    );
    expect(r.hours[13]?.wbgt).toBeUndefined();
    expect(law(r, 'kr')?.status).toBe('needsInput');
    expect(law(r, 'us-ca')).toMatchObject({ status: 'outOfScope', hours: [] });
    expect(law(r, 'in-ga')?.status).toBe('needsInput');
    expect(law(evaluate('2026-05-20', []), 'in-ga')).toBeUndefined();
  });
});

describe('the range around an estimate', () => {
  it('holds the estimate, and its lower end never falls as the estimate rises', () => {
    for (const wind of [0.5, 2, 3, 6])
      for (const sun of [0, 100, 400, 700, 900]) {
        let before = Number.NEGATIVE_INFINITY;
        for (let e = 20; e <= 42; e += 0.1) {
          const [p05, p95] = wbgtBand(wind, sun, e);
          expect(p05).toBeLessThanOrEqual(0);
          expect(p95).toBeGreaterThanOrEqual(0);
          expect(e - p95).toBeGreaterThanOrEqual(before - 1e-9);
          before = e - p95;
        }
      }
  });
  it('reaches down to what meters read when an estimate was this high', () => {
    // Doha, 14 July 2025, 9 am: 35.2 used to be given as 28.4 to 35.2.
    expect(35.2 - wbgtBand(1, 600, 35.2)[1]).toBeCloseTo(26.1, 9);
    expect(35.4 - wbgtBand(3, 800, 35.4)[1]).toBeCloseTo(28.8, 9);
    expect(wbgtBand(3, 800, 29)[1]).toBe(2.9);
  });
});

describe('plans an employer picks from', () => {
  const oregon = (heatIndexF: number, range = 0) => {
    const rule = RULES.find((r) => r.id === 'us-or-2022') as RuleVersion;
    const heat = {
      value: heatIndexF,
      lo: heatIndexF - range,
      hi: heatIndexF + range,
      mean: heatIndexF,
      count: 1,
      from: 'estimate' as const,
    };
    const h: HourInput = {
      clock: { date: '2026-07-01', hour: 13, minute: 0 },
      readings: [],
      problems: [],
      heatIndexF: heat,
    };
    return plansAt(rule, evaluateHour(rule, h, DEFAULT_SETTING, { complete: true })).map((p) => [
      p.option,
      p.reached?.clauseId,
      p.possible?.clauseId,
    ]);
  };
  it('give one row of each table, never the rows under it', () => {
    expect(oregon(110)).toEqual([
      ['Table 1', 'or-t1-100', undefined],
      ['Table 2', 'or-t2-105', undefined],
      ['NIOSH schedule', undefined, undefined],
    ]);
    expect(oregon(96)[1]).toEqual(['Table 2', 'or-t2-95', undefined]);
    expect(oregon(70)[0]).toEqual(['Table 1', undefined, undefined]);
  });
  it('give the hotter row that may have been reached beside the one that was', () => {
    expect(oregon(101, 5)).toEqual([
      ['Table 1', 'or-t1-90', 'or-t1-100'],
      ['Table 2', 'or-t2-95', 'or-t2-100'],
      ['NIOSH schedule', undefined, undefined],
    ]);
  });
});

describe('settings', () => {
  const at = (wbgtC: number, setting: Partial<Setting>) =>
    evaluate('2026-12-10', [meterAt('2026-12-10T10:00Z', { wbgtC, airC: wbgtC + 4, rh: 50 })], setting);
  it('Singapore’s rest is for heavy work', () => {
    expect(law(at(32, { work: 'heavy' }), 'sg')?.hours[13]?.strongest).toBe('sg-2026-10');
    expect(law(at(32, { work: 'light' }), 'sg')?.hours[13]?.strongest).toBe('sg-2026-drink');
  });
  it('farm work is outside Washington’s and Oregon’s encoded rules', () => {
    const r = at(32, { sector: 'agriculture' });
    expect([law(r, 'us-wa')?.status, law(r, 'us-or')?.status]).toEqual(['outOfScope', 'outOfScope']);
    expect(law(r, 'us-ca')?.hours[13]?.strongest).toBe('ca-e-6');
  });
  it('California’s list of trades leaves "other" as "cannot say", while shade still applies', () => {
    const h = law(at(32, { sector: 'other' }), 'us-ca')?.hours[13];
    expect(h?.clauses.find((c) => c.clauseId === 'ca-e')).toMatchObject({
      state: 'unknown',
      reasons: ['SECTOR_UNCLEAR'],
    });
    expect(h).toMatchObject({ state: 'applied', strongest: 'ca-d-1' });
  });
  it('Spain waits for the warning level', () => {
    const es = (officialWarning?: Setting['officialWarning']) => law(at(30, { officialWarning }), 'es');
    expect(es()?.status).toBe('needsInput');
    // Whether other measures protected the workers is beyond checking, so the warning alone never makes it certain.
    for (const level of ['orange', 'red'] as const) {
      const h = es(level)?.hours[13];
      expect(h).toMatchObject({ state: 'may', strongest: 'es-da-3' });
      expect(h?.lean).toBeUndefined();
      expect(h?.clauses[0]).toMatchObject({ reasons: ['OTHER_MEASURES'], capped: true });
    }
    expect(es('yellow')?.hours[13]?.state).toBe('not');
  });
});

describe('Oregon asks for the least of its plans', () => {
  const at = (rh: number, airC: number) =>
    law(evaluate('2026-07-01', [meterAt('2026-07-01T10:00Z', { airC, rh })]), 'us-or')?.hours[13];
  it('15 minutes at a heat index over 105, though Table 2 says 40', () => {
    expect(at(60, 36)?.strongest).toBe('or-t1-100');
  });
  it('10 minutes every 2 hours at 95 to 99, though Table 2 says 20 an hour', () => {
    const h = at(50, 32.6);
    expect(h?.clauses.find((c) => c.clauseId === 'or-t2-95')?.state).toBe('applied');
    expect(h?.strongest).toBe('or-t1-90');
  });
});

describe('Goa’s factory table', () => {
  const at = (r: Partial<Reading>, setting: Partial<Setting> = {}) =>
    law(
      evaluate('2026-07-01', [meterAt('2026-07-01T10:00Z', r)], {
        where: 'indoor',
        outsideShadeWetBulbC: 25,
        ...setting,
      }),
      'in-ga',
    )?.hours[13]?.clauses[1];
  it('reads the row, the higher row between two, and the globe when it is hotter', () => {
    expect(at({ airC: 37, wetBulbC: 28.5, globeC: 37 })).toMatchObject({
      state: 'not',
      margin: { limit: 28.5 },
    });
    expect(at({ airC: 37, wetBulbC: 28.6 })?.state).toBe('applied');
    expect(at({ airC: 34.5, wetBulbC: 28 })?.margin?.limit).toBe(28.5);
    expect(at({ airC: 36, globeC: 41, wetBulbC: 28.2 })).toMatchObject({
      state: 'applied',
      margin: { limit: 28 },
    });
  });
  it('allows as much more as the shade outside is over 27', () => {
    expect(at({ airC: 37, globeC: 37, wetBulbC: 29.4 }, { outsideShadeWetBulbC: 28 })?.state).toBe('not');
    expect(at({ airC: 37, wetBulbC: 29.4 }, { outsideShadeWetBulbC: 28 })).toMatchObject({
      state: 'unknown',
      reasons: ['NO_GLOBE'],
    });
    expect(at({ airC: 37, wetBulbC: 29.6 }, { outsideShadeWetBulbC: 28 })?.state).toBe('applied');
    expect(at({ airC: 37, wetBulbC: 29.6 }, { outsideShadeWetBulbC: undefined })).toMatchObject({
      state: 'may',
      reasons: ['NO_OUTSIDE_WET_BULB'],
    });
  });
  it('stops where the table stops', () => {
    expect(at({ airC: 48, wetBulbC: 26 })).toMatchObject({ state: 'unknown', reasons: ['OUT_OF_SCHEDULE'] });
    expect(at({ airC: 29, wetBulbC: 28, globeC: 29 })?.state).toBe('not');
  });
});

describe('breaks', () => {
  const duty = RULES.find((r) => r.id === 'sg-2026')?.clauses[0]?.duty as NonNullable<unknown> as Parameters<
    typeof breaksMeet
  >[0];
  it('Singapore: every hour, whole, not saved up', () => {
    expect(breaksMeet(duty, [{ atMinute: 50, minutes: 10 }], 60)).toBe(true);
    expect(
      breaksMeet(
        duty,
        [
          { atMinute: 20, minutes: 5 },
          { atMinute: 50, minutes: 5 },
        ],
        60,
      ),
    ).toBe(false);
    expect(breaksMeet(duty, [{ atMinute: 100, minutes: 20 }], 120)).toBe(false);
    expect(breaksMeet(duty, [], 45)).toBe(true);
  });
  it('a duty without minutes cannot be checked', () => {
    expect(() => breaksMeet({ ...duty, minutes: undefined }, [], 60)).toThrow();
  });
});

describe('the whole answer', () => {
  it('is quick enough to follow a finger', () => {
    const c = city('patna');
    evaluateDay({ place: c.place, date: '2024-05-30', readings: c.readings, rules: RULES, estimator });
    // The fastest of ten runs measures the code. A mean measures whatever else the machine was doing.
    const times = Array.from({ length: 10 }, () => {
      const start = performance.now();
      evaluateDay({ place: c.place, date: '2024-05-30', readings: c.readings, rules: RULES, estimator });
      return performance.now() - start;
    });
    // The budget is 5 ms. Ten leaves room for a slower machine.
    expect(Math.min(...times)).toBeLessThan(10);
  });

  it('has a fingerprint that moves with every input and with nothing else', async () => {
    const day = (r: Partial<Reading>, s: Partial<Setting> = {}, place = doha) =>
      fingerprint(evaluate('2026-07-01', [meterAt('2026-07-01T10:00Z', { wbgtC: 31, ...r })], s, place));
    const a = await day({});
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await day({})).toBe(a);
    expect(await day({}, {}, { ...doha, homeLaw: 'in' })).toBe(a);
    const others = await Promise.all([
      day({ wbgtC: 31.1 }),
      day({ accuracyC: 0.5 }),
      day({}, { work: 'light' }),
      day({}, {}, { ...doha, lat: 25.3 }),
    ]);
    expect(new Set([a, ...others]).size).toBe(5);
  });
});
