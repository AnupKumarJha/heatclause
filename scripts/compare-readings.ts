// Compares the two readings of every rule, fact by fact. Prints each difference and how it was settled.
// Usage: node scripts/compare-readings.ts
import { readFileSync } from 'node:fs';
import type { Clause, RuleVersion, Test } from '../src/core/types.ts';

type Facts = Record<string, string>;
interface Second {
  version: string;
  clauses: Record<string, Record<string, unknown>>;
}
export interface Difference {
  rule: string;
  clause: string;
  fact: string;
  first: string;
  second: string;
  settled?: string;
}

const load = (path: string) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url), 'utf8'));
/** The second reader named these clauses before the rule files existed. */
const SAME: Record<string, string> = load('second-reading/names.json').clauses;
const SETTLED: Omit<Difference, 'first' | 'second'>[] = load('second-reading/names.json').settled;

function flatten(t: Test | null): Exclude<Test, { all: unknown } | { any: unknown }>[] {
  if (!t) return [];
  if ('all' in t) return t.all.flatMap(flatten);
  if ('any' in t) return t.any.flatMap(flatten);
  return [t];
}

const DUTY = ['strength', 'minutes', 'everyMinutes', 'maxHours', 'notInHottestHours'] as const;

function firstFacts(c: Clause): Facts {
  const parts = flatten(c.when);
  const out: Facts = { duty: c.duty.kind };
  for (const k of DUTY) if (c.duty[k] !== undefined) out[k] = String(c.duty[k]);
  const limits = parts.flatMap((t) => ('measure' in t ? [`${t.measure} ${t.op} ${t.value} ${t.unit}`] : []));
  if (limits.length) out.limits = limits.sort().join(', ');
  for (const t of parts) {
    if ('season' in t) out.season = `${t.season.from}..${t.season.to}`;
    if ('clock' in t) out.clock = `${t.clock.from}..${t.clock.to}`;
    if ('given' in t) out.warning = t.in.join('+');
    if ('schedule' in t) {
      out.schedule = JSON.stringify(t.schedule.map((r) => [r.from, r.to, r.maxWetBulb]));
      out.shadeAbove = String(t.shadeAbove);
    }
    if ('setting' in t && t.setting.longWork) out.longWork = 'true';
    if ('setting' in t && t.setting.sector) out.sectors = [...t.setting.sector].sort().join('+');
  }
  return out;
}

function secondFacts(c: Record<string, unknown>): Facts {
  const out: Facts = { duty: String(c.duty) };
  for (const k of DUTY) if (c[k] !== undefined) out[k] = String(c[k]);
  // The second reader wrote air_f where the rule files write air_c with unit F: one thermometer, two spellings.
  const name = (m: unknown) => (m === 'air_f' ? 'air_c' : m);
  const limits: string[] = [];
  if (c.value !== undefined) limits.push(`${name(c.measure)} ${c.op} ${c.value} ${c.unit}`);
  if (c.orValue !== undefined) limits.push(`${name(c.orMeasure)} ${c.orOp} ${c.orValue} ${c.unit}`);
  if (c.below !== undefined) limits.push(`${name(c.measure)} lt ${c.below} ${c.unit}`);
  if (limits.length) out.limits = limits.sort().join(', ');
  const span = (x: unknown) => `${(x as { from: string }).from}..${(x as { to: string }).to}`;
  if (c.season) out.season = span(c.season);
  if (c.clock) out.clock = span(c.clock);
  if (c.levels) out.warning = (c.levels as string[]).join('+');
  if (c.schedule) out.schedule = JSON.stringify(c.schedule);
  if (c.shadeWetBulbAbove !== undefined) out.shadeAbove = String(c.shadeWetBulbAbove);
  if (c.longWork) out.longWork = 'true';
  if (c.sectors) out.sectors = [...(c.sectors as string[])].sort().join('+');
  return out;
}

export function compareReadings(rules: RuleVersion[]): Difference[] {
  const out: Difference[] = [];
  for (const rule of rules) {
    const second: Second = load(`second-reading/${rule.id}.json`);
    const left = new Set(Object.keys(second.clauses));
    for (const c of rule.clauses) {
      const id = SAME[c.id] ?? c.id;
      const add = (fact: string, a: string, b: string) => {
        const settled = SETTLED.find(
          (s) => s.rule === rule.id && s.clause === c.id && s.fact === fact,
        )?.settled;
        out.push({ rule: rule.id, clause: c.id, fact, first: a, second: b, settled });
      };
      const other = second.clauses[id];
      if (!other) {
        add('clause', 'read', 'not read');
        continue;
      }
      left.delete(id);
      const [a, b] = [firstFacts(c), secondFacts(other)];
      for (const fact of new Set([...Object.keys(a), ...Object.keys(b)]))
        if (a[fact] !== b[fact]) add(fact, a[fact] ?? 'nothing', b[fact] ?? 'nothing');
    }
    for (const id of left)
      out.push({ rule: rule.id, clause: id, fact: 'clause', first: 'not read', second: 'read' });
  }
  return out;
}

if (import.meta.main) {
  const { RULES } = await import('../src/core/rules.ts');
  const found = compareReadings(RULES);
  const clauses = RULES.reduce((n, r) => n + r.clauses.length, 0);
  for (const d of found)
    console.log(
      `${d.clause}, ${d.fact}\n  first:   ${d.first}\n  second:  ${d.second}\n  ${d.settled ? `settled: ${d.settled}` : 'NOT SETTLED'}\n`,
    );
  const open = found.filter((d) => !d.settled).length;
  console.log(
    `${RULES.length} versions, ${clauses} clauses, ${found.length} differences, ${open} not settled`,
  );
  process.exitCode = open ? 1 : 0;
}
