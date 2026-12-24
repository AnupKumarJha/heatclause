import { localClock } from './clock.ts';
import type { Estimator } from './estimator.ts';
import { covers, DEFAULT_SETTING, dayFacts, evaluateHour } from './evaluate.ts';
import { groupBy } from './group.ts';
import type { HourInput, Place, Reading, RuleVersion, Setting } from './types.ts';

export interface Tally {
  hours: number;
  /** Days with at least one such hour. */
  days: number;
}

export interface SeasonCount {
  /** Hours and days that had a reading. */
  hours: number;
  days: number;
  applied: Tally;
  /** May have applied, the estimate being over the limit or a condition of the law being beyond checking. */
  over: Tally;
  /** May have applied, the estimate being under the limit but within its error. */
  under: Tally;
  unknown: Tally;
  /** Either of the first two. */
  appliedOrOver: Tally;
  /** False when the rule does not reach this setting at all. Every tally is then zero. */
  covered: boolean;
}

/**
 * How often a rule would have bitten over a run of weather. The rule is applied to every day given, whether or not it
 * was in force then: the question is "what would this line have done?", not "what did the law ask?".
 */
export function countSeason(o: {
  place: Place;
  readings: Reading[];
  rule: RuleVersion;
  setting?: Partial<Setting>;
  estimator: Estimator;
}): SeasonCount {
  const setting = { ...DEFAULT_SETTING, ...o.setting };
  const days = new Map<string, HourInput[]>();
  const byHour = groupBy(o.readings, (r) => Math.floor(r.utc / 36e5));
  for (const readings of byHour.values()) {
    const clock = localClock((readings[0] as Reading).utc, o.place.zone);
    const h = o.estimator.hour(o.place, readings, setting.where, clock);
    const list = days.get(clock.date);
    if (list) list.push(h);
    else days.set(clock.date, [h]);
  }
  const tally = (): Tally => ({ hours: 0, days: 0 });
  const out: SeasonCount = {
    hours: byHour.size,
    days: days.size,
    applied: tally(),
    over: tally(),
    under: tally(),
    unknown: tally(),
    appliedOrOver: tally(),
    covered: covers(o.rule, setting),
  };
  if (!out.covered) return out;
  for (const hours of days.values()) {
    const facts = dayFacts(hours);
    const seen = new Set<Tally>();
    for (const h of hours) {
      const r = evaluateHour(o.rule, h, setting, facts);
      const hit =
        r.state === 'applied'
          ? [out.applied, out.appliedOrOver]
          : r.state === 'unknown'
            ? [out.unknown]
            : r.state === 'may'
              ? r.lean === 'under'
                ? [out.under]
                : [out.over, out.appliedOrOver]
              : [];
      for (const t of hit) {
        t.hours++;
        seen.add(t);
      }
    }
    for (const t of seen) t.days++;
  }
  return out;
}
