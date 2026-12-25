import { describe, expect, it } from 'vitest';
import type { HourInput, LawHour, LawResult, Outcome, Setting } from '../src/core/index.ts';
import {
  checkDay,
  checkPlace,
  clauseWords,
  createEstimator,
  evaluateDay,
  type Lang,
  lawWords,
  marginWords,
  type OverHealth,
  overHealth,
  REASONS,
  RULES,
  readWeather,
  readZone,
  weatherUrl,
  zoneUrl,
} from '../src/core/index.ts';
import { city, read } from './helpers.ts';

/** Words the tool must never use about its own answer: it cannot know. */
const BANNED =
  /\b(safe|safely|unsafe|legal|legally|illegal|compliant|compliance|violat\w*|breach\w*)\b|सुरक्षित|वैध|अनुपालन|उल्लंघन/i;

const estimator = await createEstimator();
const patna = city('patna');

function everySentence(lang: Lang): Set<string> {
  const out = new Set<string>();
  const settings: Partial<Setting>[] = [
    {},
    { work: 'light', sector: 'other', officialWarning: 'orange' },
    { sector: 'agriculture', forecastHighC: 38, officialWarning: 'none' },
    { where: 'indoor' },
  ];
  for (const date of ['2024-03-02', '2024-05-30', '2024-07-15'])
    for (const setting of settings)
      for (const lawAsOf of [date, '2026-12-24']) {
        const r = evaluateDay({
          place: patna.place,
          date,
          readings: patna.readings,
          rules: RULES,
          setting,
          lawAsOf,
          estimator,
        });
        for (const l of r.laws) {
          const rule = RULES.find((x) => x.id === l.version);
          for (const i of [0, 6, 13, 18]) {
            for (const over of ['over', 'may', null] as const)
              out.add(lawWords(l, rule, i, r.hours[i] as HourInput, over, lang));
            for (const c of l.hours[i]?.clauses ?? [])
              out.add(
                clauseWords(
                  c,
                  rule?.clauses.find((x) => x.id === c.clauseId)?.duty.text as never,
                  r.hours[i] as HourInput,
                  lang,
                ),
              );
          }
        }
      }
  return out;
}

describe('sentences', () => {
  it.each(['en', 'hi'] as const)('in %s never use a banned word, never come out broken', (lang) => {
    const all = [...everySentence(lang)];
    expect(all.length).toBeGreaterThan(80);
    for (const s of all) {
      expect(s).not.toMatch(BANNED);
      expect(s).not.toMatch(/undefined|null|NaN|\[object|\s{2}|\.\.|।।|: [।.]/);
      expect(s).toMatch(lang === 'hi' ? /[\u0900-\u097f].*[।.]$/ : /^[A-Z].*\.$/);
    }
  });

  it('read as specified', () => {
    const r = evaluateDay({
      place: patna.place,
      date: '2024-05-30',
      readings: patna.readings,
      rules: RULES,
      estimator,
    });
    const say = (id: string, i: number, over: OverHealth = null, lang: Lang = 'en') => {
      const l = r.laws.find((x) => x.law === id) as LawResult;
      return lawWords(
        l,
        RULES.find((x) => x.id === l.version),
        i,
        r.hours[i] as HourInput,
        over,
        lang,
      );
    };
    expect(say('qa', 13)).toBe(
      'May have applied: stop work. The estimate is 3.3 °C over the limit. A meter would settle it.',
    );
    expect(say('qa', 13, 'over', 'hi')).toBe(
      'लागू हो सकता था: काम रोकना। अनुमान सीमा से 3.3 °C ऊपर है। मीटर की रीडिंग से पक्का होगा।',
    );
    expect(say('qa', 21)).toMatch(/under the limit, within its error\.$/);
    expect(say('qa', 3)).toBe('No duty found at this hour. 3.8 °C under the limit.');
    expect(say('qa', 3, 'over')).toBe('No duty found in this law. The heat was still over the health limit.');
    expect(say('qa', 3, 'may')).toBe(
      'No duty found in this law. The heat may still have been over the health limit.',
    );
    expect(say('qa', 3, 'may', 'hi')).toMatch(/ऊपर हो सकती थी।$/);
    expect(say('cn', 13)).toMatch(
      /official forecast would settle it\. If the forecast was lower: no more than 6 hours of open-air work, and none in the hottest 3 hours\.$/,
    );
    expect(say('in', 13)).toBe('No number for work in the sun.');
    expect(say('kr', 13)).toBe(
      'Cannot say. The version we read began on 17 July 2025. We have not read what applied before.',
    );
    expect(say('kr', 13, null, 'hi')).toBe(
      'कह नहीं सकते। हमने जो संस्करण पढ़ा वह 17 जुलाई 2025 से लागू है। उससे पहले क्या लागू था, हमने नहीं पढ़ा।',
    );
    expect(say('es', 13)).toBe('Cannot say: the rule turns on that day’s official heat warning.');
    expect(say('us-ca', 13)).toMatch(/^Applied: high-heat procedures/);
  });

  it('says "exactly at the limit" and never prints a margin of 0.0', () => {
    const o = (value: number): Outcome => ({
      state: 'not',
      reasons: [],
      capped: false,
      margin: { value, unit: 'C', limit: 32.1, measure: 'wbgt_c' },
    });
    const say = (value: number) => clauseWords(o(value), { en: 'x', hi: 'x' }, {} as HourInput, 'en');
    expect(say(0)).toMatch(/Exactly at the limit, not over it/);
    expect(say(-0.01)).toMatch(/less than 0\.1 °C under the limit/);
    expect(marginWords({ value: 14.2, unit: 'F' }, 'en')).toBe('14.2 °F');
  });

  it('has a reason in both languages for every code, without a full stop so that they can be joined', () => {
    for (const [code, r] of Object.entries(REASONS)) {
      expect(r.en, code).not.toMatch(/\.$/);
      expect(r.hi, code).toMatch(/[\u0900-\u097f]/);
      expect(`${r.en} ${r.hi}`).not.toMatch(BANNED);
    }
  });

  it('answers for a column that does not exist', () => {
    const law: LawResult = {
      law: 'x',
      name: { en: 'x', hi: 'x' },
      version: 'x',
      status: 'evaluated',
      hours: [] as LawHour[],
    };
    expect(lawWords(law, RULES[0], 30, {} as HourInput, null, 'en')).toMatch(/^Cannot say/);
  });

  it('says "over the health limit" of a silent law only as surely as the health line itself does', () => {
    const health = (hours: Pick<LawHour, 'state' | 'lean'>[]) => ({ hours }) as unknown as LawResult;
    const h = health([
      { state: 'applied' },
      { state: 'may', lean: 'over' },
      { state: 'may', lean: 'under' },
      { state: 'not' },
    ]);
    expect([0, 1, 2, 3, 4].map((i) => overHealth(h, i))).toEqual(['over', 'may', null, null, null]);
  });
});

it('duty texts and notes in the rule files avoid the banned words, outside quotes', () => {
  for (const r of RULES) {
    const own = [
      r.name,
      r.scope,
      r.legalMeasure,
      r.covers?.reason,
      r.notes,
      r.clauses.map((c) => [c.duty.text, c.exceptions]),
    ];
    expect(JSON.stringify(own), r.id).not.toMatch(BANNED);
  }
});

describe('Open-Meteo', () => {
  const now = Date.parse('2026-12-24T03:00Z');
  it('asks for three days in GMT with two decimals, and no day that has not finished', () => {
    const q = (url: string) => Object.fromEntries(new URL(url).searchParams);
    expect(q(weatherUrl(25.594112, 85.137645, '2024-05-30', now))).toMatchObject({
      latitude: '25.59',
      longitude: '85.14',
      start_date: '2024-05-29',
      end_date: '2024-05-31',
      timezone: 'GMT',
      wind_speed_unit: 'ms',
    });
    expect(q(weatherUrl(25.59, 85.14, '2026-12-23', now)).end_date).toBe('2026-12-23');
    expect(new URL(zoneUrl(25.59, 85.14, '2024-05-30')).host).toBe('archive-api.open-meteo.com');
  });
  it('refuses places and days it cannot stand behind', () => {
    expect(checkPlace(70, 20)?.en).toMatch(/66/);
    expect(checkPlace(Number.NaN, 20)).not.toBeNull();
    expect(checkPlace(20, 181)?.en).toMatch(/180/);
    expect(checkPlace(25, 85)).toBeNull();
    expect(checkDay('2016-12-31', now)?.en).toBe('Weather is available from 2017-01-01 to 2026-12-23.');
    expect(checkDay('2026-12-24', now)).not.toBeNull();
    expect(checkDay('2026-12-23', now)).toBeNull();
  });
  it('turns an answer into readings, keeping gaps as gaps', () => {
    const json = {
      utc_offset_seconds: 0,
      hourly_units: { wind_speed_10m: 'm/s' },
      hourly: {
        time: ['2024-05-30T08:00', '2024-05-30T09:00'],
        temperature_2m: [40.1, null],
        relative_humidity_2m: [40, 41],
        surface_pressure: [990, 990],
        wind_speed_10m: [4, 4],
        shortwave_radiation: [800, 700],
      },
    };
    const r = readWeather(json);
    expect(r[0]).toEqual({
      utc: Date.parse('2024-05-30T08:00Z'),
      from: 'estimate',
      airC: 40.1,
      rh: 40,
      pressureHpa: 990,
      windMs: 4,
      solarWm2: 800,
    });
    expect(r[1]).not.toHaveProperty('airC');
  });
  it('explains an answer it cannot use', () => {
    expect(() => readWeather({ error: true, reason: 'Parameter out of range' })).toThrow(
      /could not answer: Parameter/,
    );
    expect(() => readWeather({ hourly: { time: [] }, utc_offset_seconds: 19800 })).toThrow(/does not know/);
    expect(() => readWeather(null)).toThrow();
    expect(readZone({ timezone: 'Asia/Kolkata' })).toBe('Asia/Kolkata');
    expect(() => readZone({})).toThrow(/time zone/);
  });
});

it('data files of the bundled cities hold every hour of the days they promise', () => {
  for (const c of JSON.parse(read('data/cities/index.json')) as { id: string; from: string; to: string }[]) {
    const x = city(c.id);
    const days = (Date.parse(c.to) - Date.parse(c.from)) / 864e5 + 1;
    expect(x.readings.length, c.id).toBe(days * 24);
    for (const r of x.readings) {
      expect(r.rh).toBeGreaterThanOrEqual(0);
      expect(r.rh).toBeLessThanOrEqual(100);
      expect(r.solarWm2).toBeGreaterThanOrEqual(0);
    }
  }
});
