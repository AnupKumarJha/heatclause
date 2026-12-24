/** Turns results into lines of plain text. Nothing here decides anything. */

import { daysBetween } from '../core/clock.ts';
import {
  type Clause,
  clauseWords,
  type DayResult,
  dateWords,
  ESTIMATED,
  type HourInput,
  lawWords,
  NOT_ADVICE,
  type Quantity,
  REASONS,
  RULES,
  type RuleVersion,
  STALE_AFTER_DAYS,
  STATE_RULES,
  type State,
} from '../core/index.ts';
import { readOn } from '../core/rules.ts';
import { clauseOf } from '../core/words.ts';

export function wrap(text: string, indent: number, width = 100): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && indent + line.length + 1 + word.length > width) {
      out.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  out.push(line);
  return out.map((l, i) => (i ? ' '.repeat(indent) + l : l));
}

const NAME = 24;
export const row = (name: string, text: string): string[] => {
  const [first, ...more] = wrap(text, NAME);
  return [`${name.padEnd(NAME - 1)} ${first}`, ...more];
};

const one = (x: number) => x.toFixed(1);
const reading = (label: string, q: Quantity | undefined, unit: string) => {
  if (!q) return `${label} not known`;
  const range = q.lo === q.hi ? '' : ` (${one(q.lo)} to ${one(q.hi)})`;
  return `${label} ${one(q.value)} ${unit}${range}`;
};

export const measurements = (h: HourInput): string =>
  [
    reading('Air', h.air, '°C'),
    reading('WBGT', h.wbgt, '°C'),
    reading('Heat index', h.heatIndexF, '°F'),
  ].join('   ');

export const source = (h: HourInput): string =>
  h.readings.length === 0
    ? 'No reading for this hour.'
    : h.readings.some((r) => r.from === 'meter')
      ? 'From the meter readings given.'
      : ESTIMATED.en;

export const problems = (h: HourInput): string[] =>
  h.problems.map((p) => `Note: ${p.detail ?? `${REASONS[p.code].en}.`}`);

/** The NIOSH line. Shown above the laws, because a silent law says nothing about health. */
function health(r: DayResult, column: number): string {
  const c =
    r.health.hours[column]?.clauses.find((x) => x.clauseId === r.health.hours[column]?.strongest) ??
    r.health.hours[column]?.clauses[0];
  if (!c) return 'not evaluated';
  const m = c.margin;
  if (!m) return `cannot say: ${c.reasons.map((code) => REASONS[code].en).join('; ')}`;
  const value = one(m.limit + m.value);
  const against = `${value} against ${one(m.limit)} °${m.unit}`;
  if (c.state === 'applied') return `over: ${against}`;
  if (c.state === 'not') return `not over: ${against}`;
  return `${c.lean === 'over' ? 'may be over' : 'may be over, though the estimate is under'}: ${against}`;
}

const overHealth = (r: DayResult, column: number) => {
  const h = r.health.hours[column];
  return h?.state === 'applied' || (h?.state === 'may' && h.lean === 'over');
};

const versionOf = (id: string | null): RuleVersion | undefined => RULES.find((v) => v.id === id);

function stale(rule: RuleVersion, today: string): string {
  const read = readOn(rule);
  const age = read ? daysBetween(read, today) : 0;
  return age > STALE_AFTER_DAYS ? ` Read ${age} days ago. The text may have changed. Check the source.` : '';
}

const lawName = (name: string) => name.replace(/ \(.*\)$/, '').slice(0, NAME - 2);

/** One hour, every law, in sentences. */
export function hourReport(r: DayResult, column: number, today: string): string[] {
  const h = r.hours[column] as HourInput;
  const laws = r.laws.flatMap((law) => {
    const rule = versionOf(law.version);
    let words = lawWords(law, rule, column, h, overHealth(r, column), 'en');
    if (law.status === 'noNumber' && rule) words += ` What it does set: ${rule.clauses[0]?.duty.text.en}.`;
    if (law.law === 'in') words += ` ${STATE_RULES.en}`;
    const now = law.hours[column];
    const stronger = now?.clauses.find((c) => c.clauseId === now.possible);
    const duty = stronger && rule ? clauseOf(rule, stronger.clauseId)?.duty.text : undefined;
    if (stronger && duty) words += ` ${clauseWords(stronger, duty, h, 'en')}`;
    if (rule) words += stale(rule, today);
    return row(lawName(law.name.en), words);
  });
  return [
    source(h),
    measurements(h),
    ...problems(h),
    '',
    ...row('HEALTH (NIOSH, not law)', health(r, column)),
    '',
    `LAWS, as if each applied here, in force on ${dateWords(r.lawAsOf, 'en')}`,
    ...laws,
  ];
}

const MARK: Record<State, string> = { applied: 'A', may: 'o', unknown: '?', not: '.' };

const STATUS = {
  noNumber: 'no number for work in the sun',
  notRead: 'cannot say: earlier law not read',
  outOfScope: 'does not cover this work',
} as const;

/** A whole day, a letter an hour. */
export function grid(r: DayResult): string[] {
  const hours = r.hours.map((h) => h.clock.hour);
  const line = (name: string, law: DayResult['health']) => {
    const status = law.status === 'evaluated' || law.status === 'needsInput' ? null : STATUS[law.status];
    const cells = law.hours.map((h) => (h.state === 'may' && h.lean === 'under' ? 'u' : MARK[h.state]));
    return `${name.padEnd(NAME - 1)} ${status ?? cells.join('')}`;
  };
  return [
    `${''.padEnd(NAME)}${hours.map((h) => Math.floor(h / 10)).join('')}`,
    `${'hour of the day'.padEnd(NAME)}${hours.map((h) => h % 10).join('')}`,
    line('Health limit (NIOSH)', r.health),
    ...r.laws.map((l) => line(lawName(l.name.en), l)),
    '',
    'A applied   o may have, the estimate is over or a condition cannot be checked   u may have, estimate under',
    '. none found   ? cannot say',
  ];
}

export const footer = (r: DayResult, print: string, estimated: boolean): string[] => [
  '',
  ...(estimated ? ['A meter on site outranks an estimate. Weather data by Open-Meteo.com (ECMWF).'] : []),
  NOT_ADVICE.en,
  `Rules ${r.rulesVersion}   Fingerprint ${print.slice(0, 16)}`,
];

export function clauseText(rule: RuleVersion, c: Clause): string[] {
  const passage = (q: Pick<Clause, 'article' | 'quote' | 'translation' | 'source'>) => [
    q.article,
    '',
    ...wrap(q.quote.text, 0),
    '',
    ...(q.quote.lang === 'en' ? [] : wrap(`In English (machine-drafted): ${q.translation.en}`, 0)),
    ...(q.source
      ? [`Source: ${q.source.url}`, `Read on ${q.source.readOn}. SHA-256 ${q.source.sha256}`]
      : []),
  ];
  return [
    `${c.id}   ${rule.name.en}   ${rule.instrument}`,
    `In force: ${rule.inForce.from ?? 'start date unknown'} to ${rule.inForce.to ?? 'now'}. Kind: ${rule.kind}.`,
    '',
    ...passage(c),
    '',
    `Duty: ${c.duty.text.en} (${c.duty.strength}).`,
    c.when ? 'Evaluated by this tool.' : 'Quoted only: the tool does not evaluate this clause.',
    ...c.exceptions.flatMap((e) => wrap(`Exception: ${e.en}`, 0)),
    ...(c.support ?? []).flatMap((s) => ['', 'Also relied on:', ...passage(s)]),
  ];
}
