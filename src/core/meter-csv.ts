import { offsetMinutes, zonedToUtc } from './clock.ts';
import { RANGES, type RangedField } from './estimator.ts';
import { toC } from './quantities.ts';
import type { Bi, Reading } from './types.ts';

export interface RowProblem {
  /** file: nothing was read. row: this row, or one value in it, was not used. note: read, but worth knowing. */
  level: 'file' | 'row' | 'note';
  /** Line in the file, counting from 1. */
  row?: number;
  message: Bi;
}

export interface MeterCsv {
  readings: Reading[];
  problems: RowProblem[];
  /** The headers that were understood, as written in the file. */
  used: string[];
}

/** More than eleven years of readings one a minute would not fit on any page; a file this long is the wrong file. */
export const MAX_ROWS = 200_000;
const HEADER_WITHIN = 15;

type Field = Exclude<RangedField, 'solarWm2' | 'pressureHpa'> | 'accuracyC';
type Column =
  | { kind: 'time' | 'date' | 'clock' }
  | { kind: 'value'; field: Field; fahrenheit: boolean }
  | { kind: 'unitless'; en: string; suggest: string }
  | { kind: 'person' }
  | { kind: 'unknown' };

const NAMES: Record<string, Field> = {
  wbgt: 'wbgtC',
  wbgt_out: 'wbgtC',
  wbgt_in: 'wbgtC',
  air: 'airC',
  air_temp: 'airC',
  air_temperature: 'airC',
  temp: 'airC',
  temperature: 'airC',
  dry_bulb: 'airC',
  ta: 'airC',
  globe: 'globeC',
  globe_temp: 'globeC',
  globe_temperature: 'globeC',
  tg: 'globeC',
  wet_bulb: 'wetBulbC',
  natural_wet_bulb: 'wetBulbC',
  nwb: 'wetBulbC',
  tnwb: 'wetBulbC',
};
const PLAIN: Record<string, Column> = {
  time: { kind: 'time' },
  datetime: { kind: 'time' },
  date_time: { kind: 'time' },
  timestamp: { kind: 'time' },
  समय: { kind: 'time' },
  date: { kind: 'date' },
  तारीख: { kind: 'date' },
  दिनांक: { kind: 'date' },
};
for (const n of [
  'rh',
  'humidity',
  'relative_humidity',
  'rh_percent',
  'humidity_percent',
  'relative_humidity_percent',
])
  PLAIN[n] = { kind: 'value', field: 'rh', fahrenheit: false };
for (const n of ['wind_m_s', 'wind_speed_m_s', 'wind_ms'])
  PLAIN[n] = { kind: 'value', field: 'windMs', fahrenheit: false };
PLAIN.accuracy_c = { kind: 'value', field: 'accuracyC', fahrenheit: false };

const PERSON = /name|worker|employee|employer|company|contractor|नाम|कामगार|मज़दूर|मजदूर|कंपनी|ठेकेदार/i;

/** "WBGT (°C)" and "wbgt_c" are the same header. */
const normal = (header: string) =>
  header
    .normalize('NFC')
    .toLowerCase()
    .replace(/m\s*\/\s*s/g, 'm_s')
    .replace(/%/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '_')
    .replace(/^_+|_+$/g, '');

function columnFor(header: string): Column {
  const key = normal(header);
  if (PLAIN[key]) return PLAIN[key];
  const unit = /^(.*?)_?(?:deg_?)?_([cf])$/.exec(key);
  const field = NAMES[unit?.[1] ?? key];
  if (field && unit) return { kind: 'value', field, fahrenheit: unit[2] === 'f' };
  if (field) return { kind: 'unitless', en: header.trim(), suggest: `${key}_c` };
  return PERSON.test(header) ? { kind: 'person' } : { kind: 'unknown' };
}

const HINDI_ZERO = 0x0966;
const plainDigits = (s: string) =>
  s.replace(/[०-९]/g, (d) => String((d.codePointAt(0) as number) - HINDI_ZERO));

const MISSING = new Set(['', '-', '--', '---', '—', 'na', 'n/a', '#n/a', 'nan', 'null', 'none', '***']);

/** Splits text into rows of cells. Quoted cells may hold separators, line breaks and doubled quotes. */
function* cells(text: string, separator: string): Generator<{ line: number; cells: string[] }> {
  let line = 1;
  let start = 1;
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else {
        if (ch === '\n') line++;
        cell += ch;
      }
    } else if (ch === '"' && cell.trim() === '') {
      quoted = true;
      cell = '';
    } else if (ch === separator) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      yield { line: start, cells: row };
      row = [];
      cell = '';
      start = ++line;
    } else cell += ch;
  }
  if (cell !== '' || row.length) yield { line: start, cells: [...row, cell] };
}

const isHeader = (columns: Column[]) =>
  columns.some((c) => c.kind === 'time' || c.kind === 'date') &&
  columns.some((c) => c.kind === 'value' || c.kind === 'unitless');

/**
 * The separator is the one under which a header row appears. Counting characters is not enough: a European file has
 * more decimal commas than semicolons.
 */
function separatorOf(opening: string[]): string {
  const found = [';', '\t', '|', ','].find((ch) =>
    opening.some((l) => {
      const [first] = cells(l, ch);
      return first !== undefined && isHeader(first.cells.map(columnFor));
    }),
  );
  return found ?? ',';
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

interface Stamp {
  year: number;
  /** Set when the order of day and month cannot be known from this row alone. */
  slash?: [first: number, second: number];
  month?: number;
  day?: number;
  hour: number;
  minute: number;
  /** Minutes ahead of UTC, when the file says so. */
  offset?: number;
}

const CLOCK = String.raw`(\d{1,2})(?::|\.)(\d{2})(?::\d{2}(?:[.,]\d+)?)?\s*([ap])?\.?m?\.?\s*(z|[+-]\d{2}:?\d{2})?`;
const ISO = new RegExp(String.raw`^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:t|\s+)${CLOCK}$`);
const SLASH = new RegExp(String.raw`^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:,?\s+)${CLOCK}$`);
const NAMED = new RegExp(String.raw`^(\d{1,2})[-\s]([a-z]{3})[a-z]*[-\s,]+(\d{4})(?:,?\s+)${CLOCK}$`);

function parseStamp(raw: string): Stamp | null {
  const s = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  const m = ISO.exec(s) ?? SLASH.exec(s) ?? NAMED.exec(s);
  if (!m) return null;
  let hour = Number(m[4]);
  const minute = Number(m[5]);
  if (m[6]) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (m[6] === 'p' ? 12 : 0);
  }
  if (hour > 23 || minute > 59) return null;
  const zone = m[7];
  const offset = !zone
    ? undefined
    : zone === 'z'
      ? 0
      : Number(`${zone[0]}1`) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(-2)));
  const [a, b, c] = [m[1], m[2], m[3]].map(Number) as [number, number, number];
  if ((m[1] as string).length === 4) return { year: a, month: b, day: c, hour, minute, offset };
  if (Number.isNaN(b)) {
    const month = MONTHS.indexOf(m[2] as string) + 1;
    return month ? { year: c, month, day: a, hour, minute, offset } : null;
  }
  return { year: c, slash: [a, b], hour, minute, offset };
}

const pad = (n: number) => String(n).padStart(2, '0');

function dateOf(s: Stamp, dayFirst: boolean | undefined): string | null {
  let { month, day } = s;
  if (s.slash) {
    if (dayFirst === undefined) return null;
    [day, month] = dayFirst ? s.slash : [s.slash[1], s.slash[0]];
  }
  const text = `${s.year}-${pad(month as number)}-${pad(day as number)}`;
  const t = Date.parse(`${text}T00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(text) ? text : null;
}

/** Wall clock to instants, remembering the offset of each day because a file has many rows a day. */
function resolver(zone: string) {
  const steady = new Map<string, number | null>();
  return (date: string, hour: number, minute: number): number[] => {
    let offset = steady.get(date);
    if (offset === undefined) {
      const noon = Date.parse(`${date}T12:00Z`);
      const around = [-27, 0, 27].map((h) => offsetMinutes(noon + h * 36e5, zone));
      offset = around.every((o) => o === around[0]) ? (around[0] as number) : null;
      steady.set(date, offset);
    }
    return offset === null
      ? zonedToUtc(date, hour, minute, zone)
      : [Date.parse(`${date}T${pad(hour)}:${pad(minute)}Z`) - offset * 6e4];
  };
}

const say = (en: string, hi: string): Bi => ({ en, hi });
const quoteList = (xs: string[]) => xs.map((x) => `"${x.trim()}"`).join(', ');

/** Turns a file's bytes into text. Excel saves "Unicode text" as UTF-16, which would otherwise read as nonsense. */
export function decodeCsv(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Older Windows exports write the degree sign as a single byte.
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/**
 * Reads a heat meter's file. Units and dates that could mean two things are refused, never guessed. The whole file is
 * read on the device; names in it are dropped before anything is returned.
 *
 * @param zone the place's time zone, used for times that do not carry their own offset
 */
export function readMeterCsv(text: string, zone: string): MeterCsv {
  const problems: RowProblem[] = [];
  const refuse = (message: Bi, row?: number): MeterCsv => ({
    readings: [],
    problems: [...problems, { level: 'file', row, message }],
    used: [],
  });

  const body = plainDigits(text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'));
  if (!body.trim()) return refuse(say('The file is empty.', 'फ़ाइल ख़ाली है।'));
  // An .xlsx file is a zip, and reads as noise.
  if (body.startsWith('PK\u0003\u0004'))
    return refuse(
      say(
        'This is an Excel workbook, not text. In Excel choose Save as, then CSV, and give that file.',
        'यह Excel की वर्कबुक है, टेक्स्ट फ़ाइल नहीं। Excel में Save as चुनें, फिर CSV, और वह फ़ाइल दें।',
      ),
    );

  const opening = body.split('\n', HEADER_WITHIN);
  const declared = /^\s*"?sep=(.)/i.exec(opening[0] as string)?.[1];
  const separator = declared ?? separatorOf(opening);

  let columns: Column[] | undefined;
  let headers: string[] = [];
  let hasDate = false;
  const rows: { line: number; stamp: Stamp; values: string[] }[] = [];
  const bad = (row: number, message: Bi) => problems.push({ level: 'row', row, message });
  let read = 0;

  for (const { line, cells: raw } of cells(body, separator)) {
    if (raw.every((c) => c.trim() === '')) continue;
    if (!columns) {
      const found = raw.map(columnFor);
      if (isHeader(found)) {
        columns = found;
        headers = raw;
        hasDate = found.some((c) => c.kind === 'date');
        const fields = found.flatMap((c) => (c.kind === 'value' ? [c.field] : []));
        const twice = fields.find((f, i) => fields.indexOf(f) !== i);
        if (twice)
          return refuse(
            say(
              `Two columns give the same thing (${quoteList(raw.filter((_, i) => (found[i] as { field?: Field }).field === twice))}). Keep one.`,
              `दो कॉलम एक ही चीज़ बताते हैं (${quoteList(raw.filter((_, i) => (found[i] as { field?: Field }).field === twice))})। एक रखें।`,
            ),
            line,
          );
        const vague = found.find((c) => c.kind === 'unitless');
        if (vague?.kind === 'unitless') {
          const f = vague.suggest.replace(/_c$/, '_f');
          return refuse(
            say(
              `Column "${vague.en}" does not say °C or °F. Name it ${vague.suggest} or ${f}.`,
              `कॉलम "${vague.en}" में °C या °F नहीं लिखा है। उसका नाम ${vague.suggest} या ${f} रखें।`,
            ),
            line,
          );
        }
        if (fields.every((f) => f === 'accuracyC' || f === 'windMs'))
          return refuse(
            say(
              'The file has no heat reading. Add a column wbgt_c.',
              'फ़ाइल में गर्मी की कोई रीडिंग नहीं है। wbgt_c नाम का कॉलम जोड़ें।',
            ),
            line,
          );
      } else if (line >= HEADER_WITHIN) break;
      continue;
    }
    if (++read > MAX_ROWS)
      return refuse(
        say(
          `The file has more than ${MAX_ROWS} rows. Cut it to the days you need.`,
          `फ़ाइल में ${MAX_ROWS} से ज़्यादा पंक्तियाँ हैं। ज़रूरी दिन ही रखें।`,
        ),
      );
    const at = (kind: Column['kind']) => raw[(columns as Column[]).findIndex((c) => c.kind === kind)] ?? '';
    const when = hasDate ? `${at('date')} ${at('time')}` : at('time');
    const stamp = parseStamp(when);
    if (!stamp) {
      bad(
        line,
        say(
          `"${when.trim()}" is not a date and time. Write it as 2026-12-01 10:00.`,
          `"${when.trim()}" तारीख और समय नहीं है। इसे 2026-12-01 10:00 की तरह लिखें।`,
        ),
      );
      continue;
    }
    rows.push({ line, stamp, values: raw });
  }
  if (!columns)
    return refuse(
      say(
        'No header row was found. The first row should name the columns, for example: time,wbgt_c',
        'कॉलम के नाम वाली पंक्ति नहीं मिली। पहली पंक्ति ऐसी हो: time,wbgt_c',
      ),
    );

  const people = headers.filter((_, i) => columns[i]?.kind === 'person');
  if (people.length)
    problems.push({
      level: 'note',
      // The header itself could be somebody's name, so it is not repeated.
      message: say(
        'We do not need names. That column was ignored and not kept.',
        'हमें नामों की ज़रूरत नहीं है। वह कॉलम छोड़ दिया गया और रखा नहीं गया।',
      ),
    });
  const unknown = headers.filter((h, i) => columns[i]?.kind === 'unknown' && h.trim());
  if (unknown.length)
    problems.push({
      level: 'note',
      message: say(
        `Columns not used: ${quoteList(unknown)}.`,
        `ये कॉलम इस्तेमाल नहीं हुए: ${quoteList(unknown)}।`,
      ),
    });

  // 13/12/2026 can only be day first. One such row settles the order for the whole file; two that disagree settle nothing.
  const slashes = rows.flatMap((r) => r.stamp.slash ?? []);
  const firsts = slashes.filter((_, i) => i % 2 === 0).some((n) => n > 12);
  const seconds = slashes.filter((_, i) => i % 2 === 1).some((n) => n > 12);
  const dayFirst = firsts === seconds ? undefined : firsts;

  const humid = columns.findIndex((c) => c.kind === 'value' && c.field === 'rh');
  if (humid >= 0) {
    const xs = rows.map((r) => number(r.values[humid] ?? '')).filter((x) => typeof x === 'number');
    if (xs.length && xs.every((x) => x <= 1) && xs.some((x) => x > 0))
      return refuse(
        say('Humidity looks like a fraction. Use 0 to 100.', 'नमी भिन्न में लगती है। 0 से 100 में लिखें।'),
      );
  }

  const resolve = resolver(zone);
  const seen = new Map<number, string>();
  const readings: Reading[] = [];
  let same = 0;
  let different = 0;
  for (const { line, stamp, values } of rows) {
    const date = dateOf(stamp, dayFirst);
    if (!date) {
      const [a, b] = stamp.slash ?? [];
      const ambiguous = a !== undefined && b !== undefined && dayFirst === undefined && (a <= 12 || b <= 12);
      bad(
        line,
        ambiguous
          ? say(
              `${a}/${b}/${stamp.year} could be two different days. Write the year first: ${stamp.year}-${pad(b)}-${pad(a)} or ${stamp.year}-${pad(a)}-${pad(b)}.`,
              `${a}/${b}/${stamp.year} दो अलग दिन हो सकते हैं। साल पहले लिखें: ${stamp.year}-${pad(b)}-${pad(a)} या ${stamp.year}-${pad(a)}-${pad(b)}।`,
            )
          : say('There is no such day.', 'ऐसा कोई दिन नहीं होता।'),
      );
      continue;
    }
    const wall = `${date} ${pad(stamp.hour)}:${pad(stamp.minute)}`;
    const instants =
      stamp.offset === undefined
        ? resolve(date, stamp.hour, stamp.minute)
        : [Date.parse(`${wall.replace(' ', 'T')}Z`) - stamp.offset * 6e4];
    if (instants.length !== 1) {
      bad(
        line,
        instants.length
          ? say(
              `${wall} happened twice, because the clocks went back. Add the offset, such as +02:00.`,
              `${wall} दो बार आया, क्योंकि घड़ियाँ पीछे की गईं। समय के साथ +02:00 जैसा अंतर लिखें।`,
            )
          : say(
              `${wall} did not happen, because the clocks went forward. Check the meter's clock.`,
              `${wall} आया ही नहीं, क्योंकि घड़ियाँ आगे की गईं। मीटर की घड़ी जाँचें।`,
            ),
      );
      continue;
    }
    const r: Reading = { utc: instants[0] as number, from: 'meter' };
    let any = false;
    columns.forEach((c, i) => {
      if (c.kind !== 'value') return;
      const raw = values[i] ?? '';
      const x = number(raw);
      if (x === undefined) return;
      if (x === null) {
        bad(
          line,
          say(
            `"${raw.trim()}" under "${headers[i]?.trim()}" is not a number.`,
            `"${headers[i]?.trim()}" के नीचे "${raw.trim()}" संख्या नहीं है।`,
          ),
        );
        return;
      }
      const value = c.fahrenheit ? toC(x) : x;
      r[c.field] = value;
      if (c.field !== 'accuracyC') any = true;
      const wrong = outOfRange(c.field, value, x, c.fahrenheit);
      if (wrong) bad(line, wrong);
    });
    if (r.accuracyC !== undefined && !(r.accuracyC >= 0 && r.accuracyC <= 10)) delete r.accuracyC;
    if (!any) {
      bad(line, say('This row has a time and no reading.', 'इस पंक्ति में समय है पर रीडिंग नहीं।'));
      continue;
    }
    const key = JSON.stringify(r);
    const before = seen.get(r.utc);
    if (before === key) {
      same++;
      continue;
    }
    if (before !== undefined) different++;
    seen.set(r.utc, key);
    readings.push(r);
  }
  if (same)
    problems.push({
      level: 'note',
      message: say(`${same} repeated rows were counted once.`, `${same} दोहराई गई पंक्तियाँ एक बार गिनी गईं।`),
    });
  if (different)
    problems.push({
      level: 'note',
      message: say(
        `${different} times have more than one reading. All are kept, and the highest is used.`,
        `${different} समय पर एक से ज़्यादा रीडिंग हैं। सब रखी गई हैं, और सबसे ऊँची इस्तेमाल होती है।`,
      ),
    });
  if (!readings.length)
    problems.push({
      level: 'file',
      message: say('No reading could be used.', 'कोई रीडिंग इस्तेमाल नहीं हो सकी।'),
    });
  readings.sort((a, b) => a.utc - b.utc);
  return {
    readings,
    problems,
    used: headers.filter((_, i) => ['time', 'date', 'value'].includes(columns[i]?.kind as string)),
  };
}

/** A number, undefined for a blank, null for anything else. A comma is a decimal comma: thousands never occur here. */
function number(raw: string): number | undefined | null {
  const s = raw.trim().replace('\u2212', '-');
  if (MISSING.has(s.toLowerCase())) return undefined;
  const m = /^([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))\s*(?:%|°\s*[cf])?$/i.exec(s);
  return m ? Number((m[1] as string).replace(',', '.')) : null;
}

function outOfRange(field: Field, value: number, typed: number, fahrenheit: boolean): Bi | null {
  if (field === 'accuracyC')
    return value >= 0 && value <= 10
      ? null
      : say(`An accuracy of ${typed} °C was not used.`, `${typed} °C की सटीकता इस्तेमाल नहीं हुई।`);
  const [min, max, label, unit] = RANGES[field];
  if (value >= min && value <= max) return null;
  const isF = unit === '°C' && !fahrenheit && value > max && toC(value) <= max;
  const shown = fahrenheit ? `${typed} °F` : `${typed} ${unit}`;
  return say(
    `${label} ${shown} is outside ${min} to ${max} ${unit} and was not used.${isF ? ' Is this in °F? Then end the column name with _f.' : ''}`,
    `${label} ${shown}, ${min} से ${max} ${unit} के बाहर है, इसलिए इस्तेमाल नहीं हुआ।${isF ? ' क्या यह °F में है? तब कॉलम के नाम के अंत में _f लिखें।' : ''}`,
  );
}
