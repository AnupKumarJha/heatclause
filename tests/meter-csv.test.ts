import { describe, expect, it } from 'vitest';
import { decodeCsv, readMeterCsv } from '../src/core/index.ts';

const INDIA = 'Asia/Kolkata';
const parse = (text: string, zone = INDIA) => {
  const r = readMeterCsv(text, zone);
  return { ...r, said: r.problems.map((p) => `${p.level}${p.row ? ` ${p.row}` : ''}: ${p.message.en}`) };
};
const iso = (utc: number | undefined) => new Date(utc as number).toISOString().slice(0, 16);

describe('a meter file', () => {
  it('reads the plain form', () => {
    const r = parse('time,wbgt_c,air_c,rh\n2026-12-01 10:00,31.5,34,60\n2026-12-01T10:30:00,32,34.5,58\n');
    expect(r.said).toEqual([]);
    expect(r.readings).toEqual([
      { utc: Date.parse('2026-12-01T04:30Z'), from: 'meter', wbgtC: 31.5, airC: 34, rh: 60 },
      { utc: Date.parse('2026-12-01T05:00Z'), from: 'meter', wbgtC: 32, airC: 34.5, rh: 58 },
    ]);
  });

  it('reads what a European Excel writes: BOM, semicolons, decimal commas, CRLF, a title row, blank lines', () => {
    const text =
      '\uFEFFHeat log;;\r\n\r\nTime;WBGT (°C);Wind (m/s)\r\n2026-12-01 10:00;31,5;1,2\r\n;;\r\n2026-12-01 11:00;32;0,8\r\n';
    const r = parse(text);
    expect(r.said).toEqual([]);
    expect(r.readings.map((x) => [x.wbgtC, x.windMs])).toEqual([
      [31.5, 1.2],
      [32, 0.8],
    ]);
    expect(r.used).toEqual(['Time', 'WBGT (°C)', 'Wind (m/s)']);
  });

  it('reads tabs, a sep line, quoted cells and a decimal comma inside quotes', () => {
    expect(parse('time\twbgt_c\n2026-12-01 10:00\t31.5').readings).toHaveLength(1);
    expect(parse('sep=;\ntime;wbgt_c\n2026-12-01 10:00;31,5').readings[0]?.wbgtC).toBe(31.5);
    expect(
      parse('"time","wbgt_c","note"\n"2026-12-01 10:00","31,5","hot, very ""hot""\nstill"').readings[0]
        ?.wbgtC,
    ).toBe(31.5);
  });

  it('reads Hindi digits and Hindi headers', () => {
    const r = parse('तारीख,समय,wbgt_c\n२०२६-१२-०१,१०:३०,३१.५');
    expect(r.said).toEqual([]);
    expect([iso(r.readings[0]?.utc), r.readings[0]?.wbgtC]).toEqual(['2026-12-01T05:00', 31.5]);
  });

  it('converts °F columns without rounding', () => {
    const r = parse('time,WBGT_F,Air Temp (°F)\n2026-12-01 10:00,90,95');
    expect(r.readings[0]?.airC).toBe(35);
    expect(r.readings[0]?.wbgtC).toBeCloseTo(32.2222, 4);
  });

  it('honours an offset in the file over the place’s zone', () => {
    const r = parse('time,wbgt_c\n2026-12-01T10:00+08:00,30\n2026-12-01T10:00Z,31\n2026-12-01T10:00-0330,32');
    expect(r.readings.map((x) => iso(x.utc))).toEqual([
      '2026-12-01T02:00',
      '2026-12-01T10:00',
      '2026-12-01T13:30',
    ]);
  });

  it('reads 12-hour clocks and month names', () => {
    const r = parse(
      'date,time,wbgt_c\n01-Dec-2026,12:15 AM,24\n1 December 2026,12:15 pm,31\n01-Dec-2026,1:05 p.m.,32',
    );
    expect(r.readings.map((x) => iso(x.utc))).toEqual([
      '2026-11-30T18:45',
      '2026-12-01T06:45',
      '2026-12-01T07:35',
    ]);
  });
});

describe('dates that could be two days', () => {
  it('are refused, with both readings of them spelled out', () => {
    const r = parse('time,wbgt_c\n01/12/2026 10:00,31');
    expect(r.readings).toEqual([]);
    expect(r.said[0]).toBe(
      'row 2: 1/12/2026 could be two different days. Write the year first: 2026-12-01 or 2026-01-12.',
    );
  });
  it('are settled when another row in the file can only be read one way', () => {
    const r = parse('time,wbgt_c\n01/12/2026 10:00,31\n13/12/2026 10:00,32');
    expect(r.readings.map((x) => iso(x.utc))).toEqual(['2026-12-01T04:30', '2026-12-13T04:30']);
    expect(iso(parse('time,wbgt_c\n12/01/2026 10:00,31\n12/13/2026 10:00,32').readings[0]?.utc)).toBe(
      '2026-12-01T04:30',
    );
  });
  it('stay refused when the rows disagree, while the clear ones are also dropped rather than guessed', () => {
    const r = parse('time,wbgt_c\n13/12/2026 10:00,31\n12/14/2026 10:00,32\n01/02/2026 10:00,30');
    expect(r.readings).toEqual([]);
  });
  it('names a day that does not exist', () => {
    expect(parse('time,wbgt_c\n2023-02-29 10:00,31\n2023-02-28 10:00,31').said).toEqual([
      'row 2: There is no such day.',
    ]);
  });
});

describe('wrong or missing values', () => {
  it('refuses a column without a unit, a file without a header, and an empty file', () => {
    expect(parse('time,WBGT\n2026-12-01 10:00,31').said).toEqual([
      'file 1: Column "WBGT" does not say °C or °F. Name it wbgt_c or wbgt_f.',
    ]);
    expect(parse('2026-12-01 10:00,31').said[0]).toMatch(/No header row/);
    for (const empty of ['', '\uFEFF', ' \r\n\r\n'])
      expect(parse(empty).said).toEqual(['file: The file is empty.']);
    expect(parse('time,wbgt_c\n').said).toEqual(['file: No reading could be used.']);
    expect(parse('time,wind_m_s\n2026-12-01 10:00,2').said[0]).toMatch(/no heat reading/);
  });
  it('refuses humidity written as a fraction', () => {
    const r = parse('time,air_c,rh\n2026-12-01 10:00,34,0.6\n2026-12-01 11:00,34,0.55');
    expect(r.readings).toEqual([]);
    expect(r.said).toEqual(['file: Humidity looks like a fraction. Use 0 to 100.']);
  });
  it('names the row and value that is out of range, and suggests °F', () => {
    const r = parse('time,wbgt_c\n2026-12-01 10:00,89.6\n2026-12-01 11:00,-999');
    expect(r.said[0]).toBe(
      'row 2: WBGT 89.6 °C is outside -10 to 50 °C and was not used. Is this in °F? Then end the column name with _f.',
    );
    expect(r.said[1]).toBe('row 3: WBGT -999 °C is outside -10 to 50 °C and was not used.');
    // Kept, so that the hour itself can say why it has no answer.
    expect(r.readings).toHaveLength(2);
  });
  it('treats dashes and NA as missing and words as mistakes', () => {
    const r = parse(
      'time,wbgt_c,air_c\n2026-12-01 10:00,-,34\n2026-12-01 11:00,hot,34\n2026-12-01 12:00,,\nlunch,31,30',
    );
    expect(r.readings.map((x) => x.wbgtC)).toEqual([undefined, undefined]);
    expect(r.said).toEqual([
      'row 5: "lunch" is not a date and time. Write it as 2026-12-01 10:00.',
      'row 3: "hot" under "wbgt_c" is not a number.',
      'row 4: This row has a time and no reading.',
    ]);
  });
  it('refuses two columns for the same thing', () => {
    expect(parse('time,wbgt_c,WBGT (°F)\n2026-12-01 10:00,31,88').said[0]).toMatch(
      /Two columns give the same thing/,
    );
  });
  it('counts repeated rows once and says when one time has two readings', () => {
    const r = parse('time,wbgt_c\n2026-12-01 10:00,31\n2026-12-01 10:00,31\n2026-12-01 10:00,32');
    expect(r.readings).toHaveLength(2);
    expect(r.said).toEqual([
      'note: 1 repeated rows were counted once.',
      'note: 1 times have more than one reading. All are kept, and the highest is used.',
    ]);
  });
  it('does not guess an hour that never was or came twice', () => {
    const r = parse(
      'time,wbgt_c\n2026-03-29 02:30,31\n2026-10-25 02:30,31\n2026-10-25 02:30+01:00,31',
      'Europe/Madrid',
    );
    expect(r.said[0]).toMatch(/did not happen, because the clocks went forward/);
    expect(r.said[1]).toMatch(/happened twice/);
    expect(r.readings.map((x) => iso(x.utc))).toEqual(['2026-10-25T01:30']);
  });
});

describe('names', () => {
  it('are dropped, and neither the name nor the header is repeated', () => {
    for (const header of ['Worker name', 'Employee', 'Company', 'कामगार का नाम']) {
      const r = parse(`time,${header},wbgt_c,shift\n2026-12-01 10:00,Somebody Real,31,A`);
      expect(r.said).toEqual([
        'note: We do not need names. That column was ignored and not kept.',
        'note: Columns not used: "shift".',
      ]);
      expect(JSON.stringify(r)).not.toContain('Somebody');
      expect(r.readings).toHaveLength(1);
    }
  });
});

describe('size and encoding', () => {
  it('reads 100,000 rows quickly', () => {
    const rows = Array.from(
      { length: 100_000 },
      (_, i) =>
        `${new Date(Date.UTC(2026, 0, 1) + i * 6e4).toISOString().slice(0, 16).replace('T', ' ')},30.5`,
    );
    const start = performance.now();
    const r = parse(`time,wbgt_c\n${rows.join('\n')}`);
    expect(r.readings).toHaveLength(100_000);
    expect(performance.now() - start).toBeLessThan(4000);
  });
  it('refuses a file longer than any meter keeps', () => {
    expect(parse(`time,wbgt_c\n${'2026-12-01 10:00,30\n'.repeat(200_001)}`).said).toEqual([
      'file: The file has more than 200000 rows. Cut it to the days you need.',
    ]);
  });
  it('decodes UTF-8, UTF-16 and older Windows files', () => {
    const text = 'time,WBGT (°C)\n';
    const utf16 = new Uint8Array(2 + text.length * 2);
    utf16.set([0xff, 0xfe]);
    [...text].forEach((ch, i) => {
      utf16[2 + i * 2] = ch.charCodeAt(0);
    });
    expect(decodeCsv(utf16)).toBe(text);
    expect(decodeCsv(new TextEncoder().encode(text))).toBe(text);
    expect(decodeCsv(Uint8Array.from(text, (ch) => ch.charCodeAt(0)))).toBe(text);
  });
  it('survives a file that is not a table', () => {
    for (const junk of ['\u0000\u0001\u0002', '{"a":1}', '"unclosed', '<html></html>', ',,,,\n,,,,'])
      expect(parse(junk).readings).toEqual([]);
  });
});
