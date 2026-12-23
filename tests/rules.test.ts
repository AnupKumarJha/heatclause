import { describe, expect, it } from 'vitest';
import { compareReadings } from '../scripts/compare-readings.ts';
import { daysBetween, NIOSH, NOT_ENCODED, RULES, readOn, validateRule } from '../src/core/index.ts';
import { read } from './helpers.ts';

const { clauses } = JSON.parse(read('data/clauses.json')) as {
  clauses: {
    id: string;
    quote: string;
    en: string;
    hi: string;
    sha256: string;
    url: string;
    readOn: string;
  }[];
};
const quotes = new Map(clauses.map((c) => [c.quote, c]));
const DEVANAGARI = /[\u0900-\u097f]/;

describe('rule files', () => {
  it.each(RULES.map((r) => [r.id, r] as const))('%s is valid', (_, rule) => {
    const r = validateRule(rule);
    expect(r.ok ? [] : r.errors).toEqual([]);
  });

  it('hold quotes that are byte-identical to the checked list, with its translation and file hash', () => {
    for (const rule of RULES)
      for (const q of rule.clauses.flatMap((c) => [c, ...(c.support ?? [])])) {
        const known = quotes.get(q.quote.text);
        expect(known, `${rule.id}: ${q.article}`).toBeDefined();
        expect(q.source).toMatchObject({ sha256: known?.sha256, readOn: known?.readOn, url: known?.url });
        expect([q.translation.en, q.translation.hi]).toEqual([known?.en, known?.hi]);
      }
  });

  it('have Hindi wherever they have English', () => {
    const walk = (x: unknown, path: string): void => {
      if (typeof x !== 'object' || x === null) return;
      // The NIOSH equations have no words to translate.
      if ('en' in x && 'hi' in x && !String(x.en).includes('log10')) expect(x.hi, path).toMatch(DEVANAGARI);
      for (const [k, v] of Object.entries(x)) walk(v, `${path}.${k}`);
    };
    for (const r of RULES) walk(r, r.id);
    walk(NOT_ENCODED, 'not encoded');
  });

  it('leave no gap and no overlap between versions of one law', () => {
    for (const law of new Set(RULES.map((r) => r.law))) {
      const versions = RULES.filter((r) => r.law === law).sort((a, b) =>
        (a.inForce.from ?? '').localeCompare(b.inForce.from ?? ''),
      );
      versions.slice(1).forEach((v, i) => {
        const before = versions[i]?.inForce.to as string;
        expect(daysBetween(before, v.inForce.from as string), `${v.id} after ${before}`).toBe(1);
      });
      expect(versions.at(-1)?.inForce.to, law).toBeNull();
    }
  });

  it('agree with the second reading, or the difference is settled in words', () => {
    expect(compareReadings(RULES).filter((d) => !d.settled)).toEqual([]);
  });

  it('carry unique clause ids and the day they were read', () => {
    const ids = RULES.flatMap((r) => r.clauses.map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of RULES) expect(readOn(r)).toBe('2026-12-24');
    expect(NIOSH.kind).toBe('guidance');
  });
});

describe('validateRule', () => {
  const good = structuredClone(RULES[2]);
  const broken = (change: (r: Record<string, never>) => void) => {
    const r = structuredClone(good) as unknown as Record<string, never>;
    change(r);
    const out = validateRule(r);
    return out.ok ? [] : out.errors;
  };
  // biome-ignore lint/suspicious/noExplicitAny: the point is to put wrong things in.
  type Any = any;

  it.each<[string, (r: Any) => void, RegExp]>([
    ['a misspelt key', (r) => Object.assign(r.clauses[0].duty, { minuts: 10 }), /"minuts" is not a name/],
    [
      'a limit written as text',
      (r) =>
        Object.assign(r, {
          clauses: [
            {
              ...r.clauses[0],
              when: { measure: 'wbgt_c', op: 'gte', value: '32', unit: 'C', averaging: 'instant' },
            },
          ],
        }),
      /value: should be a number/,
    ],
    [
      'no conditions',
      (r) => {
        r.clauses[0].when = { all: [] };
      },
      /at least one condition/,
    ],
    [
      'a day that does not exist',
      (r) => {
        r.inForce.from = '2023-02-29';
      },
      /should be a date or null/,
    ],
    [
      'a season that does not exist',
      (r) => {
        r.clauses[0].when = { season: { from: '13-01', to: '02-30' } };
      },
      /month and day/,
    ],
    [
      'a missing hash',
      (r) => {
        r.clauses[0].source.sha256 = '';
      },
      /SHA-256/,
    ],
    [
      'a missing source',
      (r) => {
        r.clauses[0].source = null;
      },
      /only a draft/,
    ],
    [
      'a claimed review',
      (r) => {
        r.encoded.lawyerReviewed = true;
      },
      /no way yet to record a review/,
    ],
    ['rest without a period', (r) => Object.assign(r.clauses[0].duty, { minutes: 10 }), /everyMinutes/],
    [
      'missing Hindi',
      (r) => {
        r.name.hi = '';
      },
      /name\.hi/,
    ],
  ])('names %s', (_, change, message) => {
    expect(broken(change).join('\n')).toMatch(message);
  });

  it.each([null, 7, 'rule', [], {}, { clauses: 3 }, { clauses: [null] }])('survives %j', (x) => {
    expect(validateRule(x).ok).toBe(false);
  });

  it('survives conditions nested without end', () => {
    let when: unknown = { measure: 'wbgt_c' };
    for (let i = 0; i < 5000; i++) when = { all: [when] };
    expect(
      broken((r: Any) => {
        r.clauses[0].when = when;
      }).join(),
    ).toMatch(/nested/);
  });
});
