import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DEFAULT_DRAFT, RULES } from '../src/core/index.ts';
import { curtain, lying, standing, sunAside } from '../src/web/figure.ts';
import { testWords } from '../src/web/limits.ts';
import { formatView, OPENING, parseView, typedNumber } from '../src/web/state.ts';
import { monthOf } from '../src/web/weather.ts';
import { clockWords, fill, lawOf, METER_AGREED, S, tidy, weekday } from '../src/web/words.ts';

describe('the address', () => {
  it('opens on Patna, 30 May 2024, at one in the afternoon', () => {
    const v = parseView('');
    expect(formatView(v)).toBe(`#${OPENING}`);
    expect(v.place.homeLaw).toBe('in');
  });
  it.each([
    '#doha/2026-07-14/9&law=today&work=moderate',
    '#patna/2024-05-30/13&draft=wbgt-gte-32C-0000-2400-0301-0731-rest15x60',
    '#26.45,80.33,Asia~Kolkata,in/2024-05-29/13&where=indoor&sector=other&new=1&warning=orange&forecast=41',
  ])('comes back as it was: %s', (hash) => expect(formatView(parseView(hash))).toBe(hash));
  it('falls back to the opening day for anything it does not understand', () => {
    for (const bad of [
      '#x',
      '#patna/2024-99-99/1',
      '#99,10,Asia~Kolkata/2024-05-29/1',
      '#1,1,Not~AZone/2024-05-29/1',
    ])
      expect(formatView(parseView(bad))).toBe(`#${OPENING}`);
  });
  it('never throws, whatever is typed after the #', () => {
    fc.assert(fc.property(fc.string(), (f: string) => Boolean(parseView(`#${f}`))));
    expect(formatView(parseView('#%E0%A4/%/&draft=%'))).toBe(`#${OPENING}`);
  });
  it('keeps a draft from a link', () => {
    expect(parseView(`#${OPENING}&draft=wbgt-gte-32C-0000-2400-0301-0731-rest15x60`).draft).toEqual(
      DEFAULT_DRAFT,
    );
  });
});

describe('typed numbers', () => {
  it.each([
    ['32.4', 32.4],
    ['३२.४', 32.4],
    ['32,4', 32.4],
    [' -3 ', -3],
    ['−3', -3],
  ])('%s is %d', (text, n) => expect(typedNumber(text)).toBe(n));
  it.each(['', '32 C', '1e3', '3.2.1', 'abc'])('"%s" is not a number', (t) =>
    expect(typedNumber(t)).toBeNaN(),
  );
});

describe('the drawing', () => {
  const ends = (path: string) => {
    const xs = [...path.matchAll(/[ML](-?[\d.]+) /g)].map((m) => Number(m[1]));
    return [Math.min(...xs), Math.max(...xs)] as [number, number];
  };
  it('hangs full dark at night, half at 45 degrees, nearly none overhead', () => {
    expect(curtain(-3)).toBe(1);
    expect(curtain(45)).toBeCloseTo(0.5, 9);
    expect(curtain(89)).toBeLessThan(0.02);
  });
  it('casts the morning shadow to the right and the evening shadow to the left', () => {
    const [, east] = ends(lying(100, 0, 100, { elevation: 30, azimuth: 90 }, 1));
    const [west] = ends(lying(100, 0, 100, { elevation: 30, azimuth: 270 }, 1));
    expect(east - 100).toBeCloseTo(173, -1);
    expect(100 - west).toBeCloseTo(173, -1);
  });
  it('stands inside its own column', () => {
    const [a, b] = ends(standing(0, 0, 100));
    expect(b - a).toBeLessThan(45);
  });
});

describe('the words', () => {
  it('says every condition of every rule in both languages', () => {
    for (const r of RULES)
      for (const c of r.clauses)
        if (c.when)
          for (const lang of ['en', 'hi'] as const) {
            const words = testWords(c.when, lang);
            expect(words.length, c.id).toBeGreaterThan(5);
            expect(words, c.id).not.toMatch(/undefined|null|\[object/);
          }
  });
  it('fills every gap', () => expect(fill('{a} to {b}', { a: 1, b: 2 })).toBe('1 to 2'));
  it('has the same gaps in both languages', () => {
    const gaps = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
    for (const [key, { en, hi }] of Object.entries(S)) expect(gaps(hi), key).toEqual(gaps(en));
  });
  it('keeps a number with its unit', () =>
    expect(tidy("15 minutes' rest at 32 °C")).toBe('15 minutes’ rest at 32\u00a0°C'));
  it('tells the time of day', () => {
    expect(clockWords(0, 0, 'en')).toBe('12:00 am');
    expect(clockWords(13, 30, 'en')).toBe('1:30 pm');
    expect(clockWords(13, 30, 'hi')).toBe('दोपहर 1:30 बजे');
    expect(weekday('2024-05-30', 'en')).toBe('Thu');
  });
  it('never calls an hour safe, legal or compliant', () => {
    const root = join(import.meta.dirname, '..');
    const files = readdirSync(join(root, 'src/web'), { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f))
      .map((f) => join('src/web', f));
    const pages = ['index.html', 'rules.html', 'proof.html', 'sources.html', 'public/404.html'];
    for (const f of [...files, ...pages]) {
      const text = readFileSync(join(root, f), 'utf8');
      expect(text, f).not.toMatch(/\b(un)?safe\b|\b(il)?legal(ly)?\b|complian|violat|\bbreach/i);
      expect(text, f).not.toMatch(/सुरक्षित|वैध|अनुपालन|उल्लंघन/);
    }
  });
});

describe('what the page says about its own evidence', () => {
  it('quotes the study’s figures as the study has them', () => {
    const { states } = JSON.parse(readFileSync('data/study.json', 'utf8')) as {
      states: { limit: number; mayOver: number; mayOverMet: number; mayOverMedianGap: number }[];
    };
    expect(METER_AGREED).toEqual(
      Object.fromEntries(
        states.map((s) => [s.limit, { met: s.mayOverMet, of: s.mayOver, gap: s.mayOverMedianGap }]),
      ),
    );
  });
  it('never calls a day before our texts "not yet law", nor India’s central rules India’s', () => {
    const said = JSON.stringify(S);
    expect(said).not.toMatch(/not yet law|तब कानून नहीं था/i);
    expect(said).not.toMatch(/India’s rules|भारत के नियमों/);
    expect(lawOf('in', { en: 'India, central rules', hi: 'भारत, केंद्रीय नियम' }).en).toBe(
      'India’s central rules',
    );
  });
});

describe('the sun and a short shadow in the drawing', () => {
  it('keeps the sun clear of the person at every height', () => {
    const [tall, r] = [96, 96 / 5.4];
    for (let up = 0; up <= 210; up += 2)
      for (const azimuth of [70, 110, 250, 290]) {
        const aside = Math.abs(sunAside(up, tall, r, azimuth));
        // The person is 0.2 of their height to each side at the widest.
        expect(up - r >= tall || aside >= r + tall * 0.2).toBe(true);
      }
    expect(sunAside(10, tall, r, 90)).toBeLessThan(0);
    expect(sunAside(10, tall, r, 270)).toBeGreaterThan(0);
    expect(sunAside(200, tall, r, 90)).toBeCloseTo(0);
  });
  it('draws a short shadow as a pool, not as a second person', () => {
    const points = (el: number) => lying(0, 0, 96, { elevation: el, azimuth: 200 }, 1).split('L').length;
    expect(points(80)).toBe(48);
    expect(points(40)).toBeGreaterThan(200);
  });
});

it('Spain’s second condition is put into words', () => {
  const spain = RULES.find((r) => r.law === 'es')?.clauses[0]?.when;
  expect(spain && testWords(spain, 'en')).toBe(
    'an official orange or red warning, if other measures did not protect the workers',
  );
});

describe('a longer run of weather', () => {
  it('is the whole month, or as much of it as is over', () => {
    const now = Date.parse('2026-12-25T10:00Z');
    expect(monthOf('2026-05-20', now)).toEqual({ from: '2026-05-01', to: '2026-05-31' });
    expect(monthOf('2024-02-10', now)).toEqual({ from: '2024-02-01', to: '2024-02-29' });
    expect(monthOf('2026-12-03', now)).toEqual({ from: '2026-12-01', to: '2026-12-24' });
  });
});
