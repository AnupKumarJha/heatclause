/**
 * Puts one made-up hour through the real evaluator. The checks state an input and a published answer; everything in
 * between is the library the site and the command line use.
 */
import { zonedToUtc } from '../core/clock.ts';
import {
  type ClauseHour,
  createEstimator,
  DEFAULT_SETTING,
  type Estimator,
  evaluateDay,
  evaluateHour,
  type HourInput,
  type LawHour,
  type Place,
  type Quantity,
  type Reading,
  RULES,
  type RuleVersion,
  type Setting,
} from '../core/index.ts';

let loading: Promise<Estimator> | undefined;
export const estimator = (): Promise<Estimator> => {
  loading ??= createEstimator();
  return loading;
};

export const rule = (id: string): RuleVersion => RULES.find((r) => r.id === id) as RuleVersion;

/** The address and the place in the source of the clause a check rests on. */
export function clauseSource(ruleId: string, clauseId: string) {
  const c = rule(ruleId).clauses.find((x) => x.id === clauseId);
  const s = c?.source;
  if (!c || !s) throw new Error(`No clause ${clauseId} in ${ruleId}`);
  return { title: rule(ruleId).instrument, where: c.article, url: s.url };
}

/** A value taken from an instrument with no stated error, so that a comparison at the limit is exact. */
export const exact = (value: number): Quantity => ({
  value,
  lo: value,
  hi: value,
  from: 'meter',
  count: 1,
  mean: value,
});

type Held = Partial<Pick<HourInput, 'wbgt' | 'air' | 'heatIndexF' | 'kmaC' | 'wetBulb' | 'globe'>>;

/** One clause of one rule against quantities held exactly. */
export function clause(
  ruleId: string,
  clauseId: string,
  held: Held,
  setting: Partial<Setting> = {},
): ClauseHour {
  const law = hourOf(ruleId, held, setting);
  return law.clauses.find((c) => c.clauseId === clauseId) as ClauseHour;
}

export function hourOf(ruleId: string, held: Held, setting: Partial<Setting> = {}): LawHour {
  const input: HourInput = {
    clock: { date: '2026-07-01', hour: 12, minute: 0 },
    readings: [],
    problems: [],
    ...held,
  };
  return evaluateHour(
    rule(ruleId),
    input,
    { ...DEFAULT_SETTING, ...setting },
    { max: held.air, complete: held.air !== undefined },
  );
}

const PLACES = {
  doha: { lat: 25.2854, lon: 51.531, zone: 'Asia/Qatar' },
  chongqing: { lat: 29.563, lon: 106.5516, zone: 'Asia/Shanghai' },
  seoul: { lat: 37.5665, lon: 126.978, zone: 'Asia/Seoul' },
  tokyo: { lat: 35.6895, lon: 139.6917, zone: 'Asia/Tokyo' },
  singapore: { lat: 1.3521, lon: 103.8198, zone: 'Asia/Singapore' },
  patna: { lat: 25.5941, lon: 85.1376, zone: 'Asia/Kolkata' },
} satisfies Record<string, Place>;

/** A whole day through evaluateDay with one meter reading, or none, at a local time. */
export async function day(
  city: keyof typeof PLACES,
  date: string,
  hour: number,
  o: { reading?: Partial<Reading>; setting?: Partial<Setting>; minute?: number } = {},
) {
  const place = PLACES[city];
  const utc = zonedToUtc(date, hour, o.minute ?? 0, place.zone)[0] as number;
  return evaluateDay({
    place,
    date,
    readings: o.reading ? [{ ...o.reading, utc, from: 'meter' }] : [],
    setting: o.setting ?? {},
    rules: RULES,
    estimator: await estimator(),
  });
}

export const lawOf = (r: Awaited<ReturnType<typeof day>>, law: string) => {
  const found = r.laws.find((l) => l.law === law);
  if (!found) throw new Error(`No row for ${law}`);
  return found;
};

export const yesNo = (c: ClauseHour): string =>
  c.state === 'applied' ? 'yes' : c.state === 'not' ? 'no' : c.state;
