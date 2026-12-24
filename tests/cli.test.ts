import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Io, run } from '../src/cli/run.ts';
import { NOT_ADVICE, RULES } from '../src/core/index.ts';
import { read } from './helpers.ts';

const NOW = Date.parse('2026-12-24T12:00Z');

async function cli(line: string, files: Record<string, string> = {}, answers: unknown[] = []) {
  const out: string[] = [];
  const err: string[] = [];
  const asked: string[] = [];
  const io: Io = {
    out: (l) => out.push(l),
    err: (l) => err.push(l),
    readFile: (path) => {
      const text = files[path];
      if (text === undefined) throw new Error('no such file');
      return new TextEncoder().encode(text);
    },
    city: (id) => JSON.parse(read(`data/cities/${id}.json`)),
    fetchJson: async (url) => {
      asked.push(url);
      const answer = answers.shift();
      if (answer === undefined) throw new Error('offline');
      return answer;
    },
    now: () => NOW,
  };
  const code = await run(line.split(' ').filter(Boolean), io);
  return { code, out: out.join('\n'), err: err.join('\n'), asked };
}

/** The words the tool may not say about its own answer. The one sentence that names them says it is not advice. */
const BANNED = /\b(safe|safely|unsafe|legal|legally|illegal|compliant|compliance|violat\w*|breach\w*)\b/i;
const ownWords = (text: string) => {
  const quoted = RULES.flatMap((r) => r.clauses).flatMap((c) =>
    [c, ...(c.support ?? [])].flatMap((q) => [q.quote.text, q.translation.en]),
  );
  return quoted.reduce(
    (t, q) => t.replaceAll(q, ''),
    text.replaceAll(NOT_ADVICE.en, '').replace(/\n +/g, ' '),
  );
};

describe('the command line', () => {
  it('answers the opening question: Patna, 30 May 2024, 13:30', async () => {
    const r = await cli('day --city patna --date 2024-05-30 --hour 13');
    expect(r.code).toBe(0);
    expect(r.out).toContain('13:30 local');
    expect(r.out).toContain('Estimated from weather data, not measured on site.');
    expect(r.out).toContain('WBGT 35.4 °C (28.8 to 36.9)');
    expect(r.out).toContain('over: 35.4 against 26.6 °C');
    expect(r.out).toMatch(/Qatar +May have applied: stop work/);
    expect(r.out).toMatch(
      /South Korea +Cannot say\. The version we read began on 17 July 2025\. We have not read what\s+applied/,
    );
    expect(r.out).toContain(NOT_ADVICE.en);
    expect(r.out).toMatch(/Fingerprint [0-9a-f]{16}/);
  });

  it('draws the whole day a letter an hour, and prints data when asked', async () => {
    const grid = await cli('day --city patna --date 2024-05-30');
    expect(grid.out).toMatch(/Qatar +\.{7}o{10}uu\.\.u\.\./);
    const json = JSON.parse((await cli('day --city patna --date 2024-05-30 --json')).out);
    expect(json.hours).toHaveLength(24);
    expect(json.fingerprint).toMatch(/^[0-9a-f]{64}$/);
  });

  it('counts a season for a line of your own, from options or a rule file', async () => {
    const r = await cli('count --city patna --measure air --value 35');
    expect(r.out).toMatch(/Applied +299 hours +52 days/);
    expect(r.out).toMatch(/May have, estimate over +359 hours +88 days/);
    const made = JSON.parse((await cli('count --city patna --measure air --value 35 --json')).out);
    const again = await cli('count --city patna --rule line.json', {
      'line.json': JSON.stringify(made.rule),
    });
    expect(again.out).toMatch(/Applied +299 hours/);
  });

  it("reads a meter's file, drops names and says which value it left out", async () => {
    const csv =
      'Name;Time;WBGT (°C)\r\nx;2026-12-24 10:00;30,5\r\nx;2026-12-24 13:00;33,2\r\ny;2026-12-24 14:00;92\r\n';
    const r = await cli('meter m.csv --zone Asia/Singapore --law sg', { 'm.csv': `\uFEFF${csv}` });
    expect(r.code).toBe(0);
    expect(r.err).toContain('We do not need names');
    expect(r.err).toContain('Line 4: WBGT 92');
    expect(r.out).toContain("Applied: 10 minutes' rest every hour");
    expect(r.out).not.toContain('Qatar');
  });

  it('shows a clause in its own words with where it was read', async () => {
    const r = await cli('clause qa-4-9');
    expect(r.out).toContain('يزيد');
    expect(r.out).toMatch(/SHA-256 [0-9a-f]{64}/);
    expect((await cli('rules')).out).toContain('Not encoded:');
    expect((await cli('cities')).out).toContain('patna');
  });

  it('asks Open-Meteo only for fetch, says so first, and rounds the place', async () => {
    const time = Array.from({ length: 48 }, (_, i) =>
      new Date(Date.parse('2024-05-29T00:00Z') + i * 36e5).toISOString().slice(0, 16),
    );
    const flat = (x: number) => time.map(() => x);
    const weather = {
      utc_offset_seconds: 0,
      hourly_units: { wind_speed_10m: 'm/s' },
      hourly: {
        time,
        temperature_2m: flat(36),
        relative_humidity_2m: flat(50),
        surface_pressure: flat(1000),
        wind_speed_10m: flat(2),
        shortwave_radiation: flat(500),
      },
    };
    const r = await cli('fetch --lat 25.59412 --lon 85.13765 --date 2024-05-30 --hour 13', {}, [
      weather,
      { timezone: 'Asia/Kolkata' },
    ]);
    expect(r.code).toBe(0);
    expect(r.err).toContain('Contacting Open-Meteo');
    expect(r.asked[0]).toContain('latitude=25.59&longitude=85.14');
    expect(r.out).toContain('13:30 local');
    const offline = await cli('fetch --lat 25 --lon 85 --date 2024-05-30');
    expect([offline.code, offline.err.includes('Could not reach Open-Meteo')]).toEqual([2, true]);
  });

  it.each([
    ['day --city delhi --date 2024-05-30', 'No city "delhi"'],
    ['day --city patna --date 2025-05-30', 'heatclause fetch'],
    ['day --city patna --date 2023-02-29', 'is not a date'],
    ['day --city patna', 'Say --date'],
    ['day --city patna --date 2024-05-30 --hour 1.5', 'whole number'],
    ['day --city seville --date 2026-05-30 --hour 25', 'from 0 to 23'],
    ['day --city patna --date 2024-05-30 --work heavvy', 'is not one of'],
    ['day --city patna --date 2024-05-30 --wrok heavy', 'There is no option --wrok'],
    ['count --city patna --measure air --value abc', 'must be a number'],
    ['count --city patna --rule x.json', 'Cannot read'],
    ['meter nofile.csv --zone Asia/Kolkata', 'Cannot read'],
    ['meter', 'Name the file'],
    ['fetch --lat 80 --lon 0 --date 2024-05-30', 'outside -66 to 66'],
    ['fetch --lat 10 --lon 10 --date 2030-01-01', 'available from 2017-01-01'],
    ['clause zz', 'No clause "zz"'],
    ['dya', 'There is no command'],
  ])('refuses "%s" in words, with exit code 2', async (line, words) => {
    const r = await cli(line);
    expect(r.code).toBe(2);
    expect(r.err).toContain(words);
    expect(r.asked).toEqual([]);
  });

  it('reads the sample file printed in the README, with the README’s own command', async () => {
    const readme = read('README.md');
    const csv = /```csv\n([\s\S]*?)```/.exec(readme)?.[1] as string;
    const line = /heatclause (meter readings\.csv .*)/.exec(readme)?.[1] as string;
    const r = await cli(line, { 'readings.csv': csv });
    expect(r.out).toMatch(/Applied: stop work/);
  });

  it('says an Excel workbook is one', async () => {
    const r = await cli('meter book.xlsx --zone Asia/Kolkata', { 'book.xlsx': 'PK\u0003\u0004\u0014\u0000' });
    expect(r.err).toContain('Excel workbook');
  });

  it('never calls anything safe, legal or compliant', async () => {
    const lines = [
      'help',
      'rules',
      'day --city patna --date 2024-05-30 --hour 13',
      'day --city seville --date 2026-08-10 --hour 15 --warning orange',
      'day --city tokyo --date 2025-07-20 --hour 3',
      'count --city doha --measure wbgt --value 32',
    ];
    for (const line of lines) {
      const r = await cli(line);
      expect(ownWords(`${r.out}\n${r.err}`), line).not.toMatch(BANNED);
    }
  });

  it('ships a version that matches package.json', async () => {
    const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    expect((await cli('--version')).out).toContain(`heatclause ${version},`);
  });
});

describe('the opening day, in full', () => {
  it("says both of China's possibilities", async () => {
    const r = await cli('day --city patna --date 2024-05-30 --hour 13');
    expect(r.out.replace(/\n +/g, ' ')).toContain('If the forecast was lower: no more than 6 hours');
  });

  it('says how to see a rule that is only for indoor work', async () => {
    const r = await cli('meter m.csv --zone Asia/Kolkata --law in-ga', {
      'm.csv': 'time,wet_bulb_c\n2026-05-01 10:00,31',
    });
    expect([r.code, r.err.includes('--where indoor')]).toEqual([2, true]);
  });
});
