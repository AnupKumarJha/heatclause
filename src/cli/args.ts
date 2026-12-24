/** Reads the words after the command, and says plainly what is wrong with them. */
import { parseArgs } from 'node:util';

export class BadInput extends Error {}

const OPTIONS = [
  'city',
  'date',
  'hour',
  'law-as-of',
  'lat',
  'lon',
  'zone',
  'law',
  'work',
  'where',
  'sector',
  'warning',
  'forecast-high',
  'shade-wet-bulb',
  'measure',
  'op',
  'value',
  'unit',
  'rule',
] as const;
const FLAGS = ['json', 'help', 'version', 'new-to-heat', 'short-work'] as const;

export type Args = {
  words: string[];
  values: Partial<Record<(typeof OPTIONS)[number], string>>;
  flags: Set<(typeof FLAGS)[number]>;
};

export function readArgs(argv: string[]): Args {
  const options = Object.fromEntries([
    ...OPTIONS.map((o) => [o, { type: 'string' as const }]),
    ...FLAGS.map((f) => [f, { type: 'boolean' as const }]),
  ]);
  // A negative number is a value, not another option: join it to the option before it.
  const joined: string[] = [];
  for (const word of argv) {
    const before = joined.at(-1);
    if (/^-\.?\d/.test(word) && before?.startsWith('--') && !before.includes('='))
      joined[joined.length - 1] = `${before}=${word}`;
    else joined.push(word);
  }
  try {
    const { values, positionals } = parseArgs({ args: joined, options, allowPositionals: true });
    return {
      words: positionals,
      values: values as Args['values'],
      flags: new Set(FLAGS.filter((f) => (values as Record<string, unknown>)[f] === true)),
    };
  } catch (e) {
    const text = e instanceof Error ? e.message : String(e);
    const unknown = /Unknown option '([^']+)'/.exec(text)?.[1];
    throw new BadInput(
      unknown ? `There is no option ${unknown}. Run: heatclause --help` : `${text.split('. ')[0]}.`,
    );
  }
}

export function need(a: Args, name: keyof Args['values']): string {
  const v = a.values[name];
  if (v === undefined || v === '') throw new BadInput(`Say --${name}. Run: heatclause --help`);
  return v;
}

export function oneOf<T extends string>(
  a: Args,
  name: keyof Args['values'],
  allowed: readonly T[],
): T | undefined {
  const v = a.values[name];
  if (v === undefined) return undefined;
  if ((allowed as readonly string[]).includes(v)) return v as T;
  throw new BadInput(`--${name} "${v}" is not one of: ${allowed.join(', ')}.`);
}

export function number(a: Args, name: keyof Args['values'], min: number, max: number): number | undefined {
  const v = a.values[name];
  if (v === undefined) return undefined;
  const x = v.trim() === '' ? Number.NaN : Number(v);
  if (x >= min && x <= max) return x;
  throw new BadInput(`--${name} "${v}" must be a number from ${min} to ${max}.`);
}

export function needNumber(a: Args, name: keyof Args['values'], min: number, max: number): number {
  need(a, name);
  return number(a, name, min, max) as number;
}
