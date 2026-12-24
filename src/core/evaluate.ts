import { dayColumns, localClock, parseDate } from './clock.ts';
import { compareDuties, restPerHour } from './duties.ts';
import type { Estimator } from './estimator.ts';
import { groupBy } from './group.ts';
import { evaluateTest, stateRank } from './logic.ts';
import { NIOSH, RULES_VERSION } from './rules.ts';
import type {
  Clause,
  ClauseHour,
  DayFacts,
  DayResult,
  HourInput,
  LawHour,
  LawResult,
  Place,
  Reading,
  RuleVersion,
  Setting,
} from './types.ts';

export const DEFAULT_SETTING: Setting = {
  where: 'outdoor-sun',
  work: 'heavy',
  sector: 'construction',
  usedToHeat: true,
  longWork: true,
};

/** Rows on the page, after the home law. */
export const LAW_ORDER = ['in', 'in-ga', 'qa', 'cn', 'sg', 'kr', 'jp', 'es', 'us-ca', 'us-wa', 'us-or'];

export function dayFacts(hours: HourInput[]): DayFacts {
  let max: DayFacts['max'];
  for (const h of hours) if (h.air && (!max || h.air.value > max.value)) max = h.air;
  return { max, complete: hours.length > 0 && hours.every((h) => h.air) };
}

const minutesOf = (c: Clause) => restPerHour(c.duty);

/**
 * Where an employer may choose between plans, only the plan that asks for least is certainly required. For each level
 * of certainty this finds the least any plan asks, and keeps the clause that says so.
 */
function leastOption(clauses: Clause[], hours: ClauseHour[]): ClauseHour[] {
  const plans = groupBy(
    clauses.flatMap((c, i) => (c.option && c.when ? [{ c, h: hours[i] as ClauseHour }] : [])),
    ({ c }) => c.option as string,
  );
  const level = (h: ClauseHour) => stateRank(h.state) + (h.lean === 'over' ? 0.5 : 0);
  const levels = [...new Set([...plans.values()].flat().map(({ h }) => level(h)))];
  const kept = new Set<ClauseHour>();
  for (const l of levels) {
    const asks = [...plans.values()].map((plan) =>
      plan
        .filter(({ h }) => level(h) >= l)
        .reduce<(typeof plan)[number] | undefined>(
          (a, b) => (a && minutesOf(a.c) >= minutesOf(b.c) ? a : b),
          undefined,
        ),
    );
    // A plan that asks for nothing at this level is the least there is.
    if (asks.some((a) => !a)) continue;
    const least = (asks as { c: Clause; h: ClauseHour }[]).reduce((a, b) =>
      minutesOf(b.c) < minutesOf(a.c) ? b : a,
    );
    kept.add(least.h);
  }
  return [...kept];
}

export interface PlanHour {
  /** The plan's name in the rule file, such as "Table 1". */
  option: string;
  /** The clauses of the plan, one for each row of its table. */
  clauses: Clause[];
  /** The hottest row the hour surely reached, or null. The rows under it are then beside the point. */
  reached: ClauseHour | null;
  /** A hotter row it may have reached, or null. */
  possible: ClauseHour | null;
}

/** For a law that lets the employer choose between plans: what each plan would have asked in one hour, had it been chosen. */
export function plansAt(rule: RuleVersion, hour: LawHour | undefined): PlanHour[] {
  const plans = groupBy(
    rule.clauses.filter((c) => c.option),
    (c) => c.option as string,
  );
  return [...plans].map(([option, clauses]) => {
    const rows = clauses
      .flatMap((c) => {
        const h = hour?.clauses.find((x) => x.clauseId === c.id);
        return h ? [{ h, rest: minutesOf(c) }] : [];
      })
      .sort((a, b) => b.rest - a.rest);
    const reached = rows.find(({ h }) => h.state === 'applied');
    const may = rows.filter(({ h, rest }) => h.state === 'may' && rest > (reached?.rest ?? 0));
    const possible = may.find(({ h }) => h.lean === 'over') ?? may[0];
    return { option, clauses, reached: reached?.h ?? null, possible: possible?.h ?? null };
  });
}

/** Evaluates every clause of one version for one hour and sums them up. */
export function evaluateHour(rule: RuleVersion, h: HourInput, s: Setting, day: DayFacts): LawHour {
  const evaluated = rule.clauses.filter((c) => c.when);
  const clauses = evaluated.map(
    (c): ClauseHour => ({
      clauseId: c.id,
      ...evaluateTest(c.when as NonNullable<Clause['when']>, h, s, day),
    }),
  );
  const dutyOf = (id: string) => (evaluated.find((c) => c.id === id) as Clause).duty;
  const hasRequired = evaluated.some((c) => c.duty.strength === 'required');
  const pool = [
    ...clauses.filter((_, i) => !evaluated[i]?.option),
    ...leastOption(evaluated, clauses),
  ].filter((c) => !hasRequired || dutyOf(c.clauseId).strength === 'required');

  const byStrength = (a: ClauseHour, b: ClauseHour) => compareDuties(dutyOf(a.clauseId), dutyOf(b.clauseId));
  const state = pool.reduce<LawHour['state']>(
    (a, c) => (stateRank(c.state) > stateRank(a) ? c.state : a),
    'not',
  );
  const top = pool.filter((c) => c.state === state);
  const over = top.filter((c) => c.lean === 'over');
  const strongest = [...(over.length ? over : top)].sort(byStrength)[0];
  if (stateRank(state) < stateRank('may') || !strongest)
    return { state, strongest: null, possible: null, clauses };

  const stronger = (lean: 'over' | 'under') =>
    pool
      .filter((c) => c.state === 'may' && c.lean === lean && byStrength(c, strongest) < 0)
      .sort(byStrength)[0];
  return {
    state,
    lean: state === 'may' ? strongest.lean : undefined,
    strongest: strongest.clauseId,
    possible: (stronger('over') ?? stronger('under'))?.clauseId ?? null,
    clauses,
  };
}

const inForce = (v: RuleVersion, date: string) =>
  (v.inForce.from ?? '0000') <= date && date <= (v.inForce.to ?? '9999');

/** The version of a law in force on a day, or undefined. */
export const versionOn = (rules: RuleVersion[], law: string, date: string): RuleVersion | undefined =>
  rules.find((r) => r.law === law && inForce(r, date));

const NEEDS = new Set(['NEEDS_OFFICIAL_WARNING', 'NEEDS_OFFICIAL_FORECAST', 'INDOOR_NO_READING']);

export const covers = (rule: RuleVersion, s: Setting): boolean =>
  (rule.covers?.where?.includes(s.where) ?? true) && (rule.covers?.sector?.includes(s.sector) ?? true);

function evaluateLaw(
  versions: RuleVersion[],
  hours: HourInput[],
  s: Setting,
  day: DayFacts,
  asOf: string,
): LawResult | null {
  const first = versions[0] as RuleVersion;
  const rule = versions.find((v) => inForce(v, asOf));
  if (!rule) {
    const starts = versions.map((v) => v.inForce.from as string).sort();
    const base = { law: first.law, name: first.name, version: null, hours: [] };
    return { ...base, status: 'notRead', startsOn: starts[0] };
  }
  const base = { law: rule.law, name: rule.name, version: rule.id };
  if (rule.clauses.every((c) => !c.when)) return { ...base, status: 'noNumber', hours: [] };
  if (!covers(rule, s))
    return rule.covers?.hideOutside
      ? null
      : { ...base, status: 'outOfScope', reason: rule.covers?.reason, hours: [] };
  const out = hours.map((h) => evaluateHour(rule, h, s, day));
  const needs =
    out.length > 0 &&
    out.every(
      (h) => h.state === 'unknown' && h.clauses.some((c) => c.reasons.some((code) => NEEDS.has(code))),
    );
  return { ...base, status: needs ? 'needsInput' : 'evaluated', hours: out };
}

/** The hours of a local day, each with the readings that fall inside it. */
export function dayHours(
  place: Place,
  date: string,
  readings: Reading[],
  where: Setting['where'],
  estimator: Estimator,
): HourInput[] {
  return dayColumns(date, place.zone).map((column) => {
    const mine = readings.filter((r) => r.utc >= column.startUtc && r.utc < column.endUtc);
    const first = mine.find((r) => r.from === 'meter') ?? mine[0];
    return estimator.hour(place, mine, where, localClock(first?.utc ?? column.startUtc, place.zone));
  });
}

export interface DayOptions {
  place: Place;
  /** Local calendar day, year-month-day. */
  date: string;
  /** Any span of readings. Those outside the day are ignored. */
  readings: Reading[];
  setting?: Partial<Setting>;
  rules: RuleVersion[];
  /** Which day's law to use. Defaults to `date`. */
  lawAsOf?: string;
  estimator: Estimator;
}

/** What each law asked for in each hour of one day, as if every law applied at the place. */
export function evaluateDay(o: DayOptions): DayResult {
  const setting = { ...DEFAULT_SETTING, ...o.setting };
  const lawAsOf = parseDate(o.lawAsOf ?? o.date);
  const hours = dayHours(o.place, o.date, o.readings, setting.where, o.estimator);
  const day = dayFacts(hours);
  const health = o.rules.filter((r) => r.kind === 'guidance');
  const byLaw = groupBy(
    o.rules.filter((r) => r.kind !== 'guidance'),
    (r) => r.law,
  );
  const place = (law: string) => {
    if (law === o.place.homeLaw) return -1;
    const i = LAW_ORDER.indexOf(law);
    return i < 0 ? LAW_ORDER.length : i;
  };
  const laws = [...byLaw.values()]
    .sort((a, b) => place((a[0] as RuleVersion).law) - place((b[0] as RuleVersion).law))
    .flatMap((versions) => evaluateLaw(versions, hours, setting, day, lawAsOf) ?? []);
  return {
    place: o.place,
    date: o.date,
    setting,
    lawAsOf,
    hours,
    health: evaluateLaw(health.length ? health : [NIOSH], hours, setting, day, lawAsOf) as LawResult,
    laws,
    rulesVersion: RULES_VERSION,
  };
}
