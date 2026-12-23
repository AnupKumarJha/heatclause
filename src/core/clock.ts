import type { Clock } from './types.ts';

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(zone: string): Intl.DateTimeFormat {
  let f = formatters.get(zone);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat('en-GB', {
        timeZone: zone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      throw new RangeError(
        `"${zone}" is not a time zone this device knows. Use a name such as Asia/Kolkata.`,
      );
    }
    formatters.set(zone, f);
  }
  return f;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** What a wall clock in `zone` shows at an instant. Never reads the current time. */
export function localClock(utc: number, zone: string): Clock {
  // "30/05/2024, 13:30". Slicing is several times faster than formatToParts, which a whole season would feel.
  const s = formatter(zone).format(utc);
  return {
    date: `${s.slice(6, 10)}-${s.slice(3, 5)}-${s.slice(0, 2)}`,
    hour: Number(s.slice(12, 14)),
    minute: Number(s.slice(15, 17)),
  };
}

/** Minutes the zone is ahead of UTC at an instant. */
export function offsetMinutes(utc: number, zone: string): number {
  const c = localClock(utc, zone);
  return Math.round((Date.parse(`${c.date}T${pad(c.hour)}:${pad(c.minute)}Z`) - utc) / 6e4);
}

/** Checks a calendar date and returns it, so that "2023-02-29" cannot slip through as 1 March. */
export function parseDate(date: string): string {
  const t = Date.parse(`${date}T00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== date)
    throw new RangeError(`"${date}" is not a date. Write it as year-month-day, such as 2024-05-30.`);
  return date;
}

/** Whole days from `a` to `b`. */
export const daysBetween = (a: string, b: string): number =>
  Math.round((Date.parse(`${b}T00:00Z`) - Date.parse(`${a}T00:00Z`)) / 864e5);

/**
 * The instants at which a wall clock shows a given time: normally one, none in a spring gap, two in an autumn
 * repeat (earliest first).
 */
export function zonedToUtc(date: string, hour: number, minute: number, zone: string): number[] {
  const wall = Date.parse(`${date}T${pad(hour)}:${pad(minute)}Z`);
  const offsets = new Set([-26, -13, 0, 13, 26].map((h) => offsetMinutes(wall + h * 36e5, zone)));
  return [...offsets]
    .map((o) => wall - o * 6e4)
    .filter((t) => {
      const c = localClock(t, zone);
      return c.date === date && c.hour === hour && c.minute === minute;
    })
    .sort((a, b) => a - b);
}

export interface Column {
  hour: number;
  startUtc: number;
  endUtc: number;
}

const QUARTER = 9e5;

/**
 * The clock hours of a local day, in order: 24 of them, or 23 and 25 on the days the clocks change.
 * A repeated hour is two columns, because two different hours were worked.
 */
export function dayColumns(date: string, zone: string): Column[] {
  parseDate(date);
  const guess = Date.parse(`${date}T00:00Z`) - offsetMinutes(Date.parse(`${date}T12:00Z`), zone) * 6e4;
  const columns: Column[] = [];
  let offset = Number.NaN;
  // Every zone in use is a whole number of quarter hours from UTC, and no clock change is longer than three hours.
  for (let t = guess - 3 * 36e5; t < guess + 28 * 36e5; t += QUARTER) {
    const c = localClock(t, zone);
    if (c.date !== date) continue;
    const o = c.hour * 60 + c.minute - t / 6e4;
    const last = columns.at(-1);
    // `o` changes by 1440 a day but is constant within one, unless the clocks changed.
    if (last && last.hour === c.hour && o === offset) last.endUtc = t + QUARTER;
    else columns.push({ hour: c.hour, startUtc: t, endUtc: t + QUARTER });
    offset = o;
  }
  return columns;
}
