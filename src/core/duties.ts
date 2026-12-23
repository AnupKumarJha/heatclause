import type { Duty, DutyKind } from './types.ts';

/** From the duty that changes a working hour most to the one that changes it least. */
const ORDER: DutyKind[] = [
  'stop',
  'limit-exceeded',
  'rest',
  'limit-hours',
  'adapt',
  'rotate',
  'one-of',
  'procedure',
  'shade',
  'water',
];

/** Rest asked for, as minutes in each hour. Zero for duties that are not about rest. */
export const restPerHour = (d: Duty): number =>
  d.minutes && d.everyMinutes ? (d.minutes * 60) / d.everyMinutes : 0;

/** Sorts the stronger duty first. A required duty always comes before a recommended one. */
export function compareDuties(a: Duty, b: Duty): number {
  return (
    Number(a.strength === 'recommended') - Number(b.strength === 'recommended') ||
    ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) ||
    restPerHour(b) - restPerHour(a)
  );
}

export interface Break {
  /** Minutes after the start of work. */
  atMinute: number;
  minutes: number;
}

/**
 * Whether the breaks taken satisfy a rest duty that applied for the whole of `workMinutes`.
 *
 * Follows the four answers published by Singapore's ministry, which are held as data on the duty: a break may not be
 * split, breaks may not be saved up and combined, and an ordinary break in the same hour counts. A break belongs to
 * the period in which it starts; the ministry does not say otherwise. Where a law is silent on splitting, the minutes
 * in a period are added up. A period cut short by the end of work is not checked.
 */
export function breaksMeet(duty: Duty, breaks: Break[], workMinutes: number): boolean {
  if (!duty.minutes || !duty.everyMinutes) throw new RangeError('This duty does not set minutes of rest.');
  const { minutes, everyMinutes } = duty;
  if (duty.mayBeCombined) {
    const periods = Math.floor(workMinutes / everyMinutes);
    return breaks.reduce((sum, b) => sum + b.minutes, 0) >= periods * minutes;
  }
  for (let start = 0; start + everyMinutes <= workMinutes; start += everyMinutes) {
    const mine = breaks.filter((b) => b.atMinute >= start && b.atMinute < start + everyMinutes);
    const rested =
      duty.mayBeSplit === false
        ? Math.max(0, ...mine.map((b) => b.minutes))
        : mine.reduce((sum, b) => sum + b.minutes, 0);
    if (rested < minutes) return false;
  }
  return true;
}
