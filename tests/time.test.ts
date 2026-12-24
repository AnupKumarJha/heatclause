import { describe, expect, it } from 'vitest';
import { zonedToUtc } from '../src/core/clock.ts';
import { dayColumns, daysBetween, localClock, parseDate, sunPosition } from '../src/core/index.ts';

const at = (iso: string) => Date.parse(iso);
const hours = (date: string, zone: string) => dayColumns(date, zone).map((c) => c.hour);

describe('local time', () => {
  it('08:00 UTC falls in the 13:00 column in Patna, read at 13:30', () => {
    expect(localClock(at('2024-05-30T08:00Z'), 'Asia/Kolkata')).toEqual({
      date: '2024-05-30',
      hour: 13,
      minute: 30,
    });
  });

  it('reads Darwin at half past and Kathmandu at a quarter to', () => {
    expect(localClock(at('2026-10-01T04:00Z'), 'Australia/Darwin')).toMatchObject({ hour: 13, minute: 30 });
    expect(localClock(at('2026-10-01T04:00Z'), 'Asia/Kathmandu')).toMatchObject({ hour: 9, minute: 45 });
  });

  it('shows midnight as hour 0 of the new day', () => {
    expect(localClock(at('2026-07-01T00:00Z'), 'UTC')).toEqual({ date: '2026-07-01', hour: 0, minute: 0 });
  });

  it.each([
    ['Asia/Kolkata', '2024-05-30', '2024-05-29T18:30Z'],
    ['Asia/Kathmandu', '2024-05-30', '2024-05-29T18:15Z'],
    ['America/Los_Angeles', '2026-07-01', '2026-07-01T07:00Z'],
    ['Pacific/Kiritimati', '2026-07-01', '2026-06-30T10:00Z'],
    ['Pacific/Pago_Pago', '2026-07-01', '2026-07-01T11:00Z'],
  ])('a day in %s has 24 columns of an hour, from its own midnight', (zone, date, midnight) => {
    const cols = dayColumns(date, zone);
    expect(cols.map((c) => c.hour)).toEqual(Array.from({ length: 24 }, (_, i) => i));
    expect(cols[0]?.startUtc).toBe(at(midnight));
    for (const c of cols) expect(c.endUtc - c.startUtc).toBe(36e5);
  });

  it('has 23 columns when the clocks go forward and 25 when they go back', () => {
    expect(hours('2026-03-29', 'Europe/Madrid')).toEqual([
      0,
      1,
      ...Array.from({ length: 21 }, (_, i) => i + 3),
    ]);
    const autumn = hours('2026-10-25', 'Europe/Madrid');
    expect(autumn).toHaveLength(25);
    expect(autumn.slice(0, 5)).toEqual([0, 1, 2, 2, 3]);
  });

  it('covers the day without a hole, also where the change is half an hour or at midnight', () => {
    for (const [date, zone] of [
      ['2026-04-05', 'Australia/Lord_Howe'],
      ['2026-10-04', 'Australia/Lord_Howe'],
      ['2026-09-06', 'America/Santiago'],
      ['2026-04-24', 'Africa/Cairo'],
    ] as const) {
      const cols = dayColumns(date, zone);
      cols.slice(1).forEach((c, i) => {
        expect(c.startUtc, `${zone} ${date}`).toBe(cols[i]?.endUtc);
      });
      expect(localClock((cols[0]?.startUtc as number) - 1, zone).date < date).toBe(true);
      expect(localClock(cols.at(-1)?.endUtc as number, zone).date > date).toBe(true);
    }
  });

  it('finds none, one or two instants for a wall clock', () => {
    expect(zonedToUtc('2026-03-29', 2, 30, 'Europe/Madrid')).toEqual([]);
    expect(zonedToUtc('2026-10-25', 2, 30, 'Europe/Madrid')).toEqual([
      at('2026-10-25T00:30Z'),
      at('2026-10-25T01:30Z'),
    ]);
    expect(zonedToUtc('2026-07-01', 13, 30, 'Asia/Kolkata')).toEqual([at('2026-07-01T08:00Z')]);
  });

  it('accepts 29 February only in leap years', () => {
    expect(parseDate('2024-02-29')).toBe('2024-02-29');
    for (const wrong of ['2023-02-29', '2024-13-01', '30/05/2024', '2024-5-3', '', '2024-04-31'])
      expect(() => parseDate(wrong), wrong).toThrow(/year-month-day/);
    expect(daysBetween('2024-02-28', '2024-03-01')).toBe(2);
  });

  it('explains an unknown time zone', () => {
    expect(() => localClock(0, 'Asia/Patna')).toThrow(/Asia\/Kolkata/);
  });
});

describe('the sun', () => {
  it('stands almost overhead at Patna on 30 May 2024 at 11:47', () => {
    const noon = sunPosition(at('2024-05-30T06:17Z'), 25.5941, 85.1376);
    expect(noon.elevation).toBeCloseTo(86.26, 1);
    const s = sunPosition(at('2024-05-30T08:00Z'), 25.5941, 85.1376);
    expect(s.elevation).toBeCloseTo(66.2, 1);
    expect(1 / Math.tan((s.elevation * Math.PI) / 180)).toBeCloseTo(0.44, 2);
  });

  it('is in the north at noon in Darwin in June and in the south in Madrid', () => {
    expect(
      Math.cos((sunPosition(at('2026-06-21T03:47Z'), -12.46, 130.85).azimuth * Math.PI) / 180),
    ).toBeGreaterThan(0.9);
    expect(Math.cos((sunPosition(at('2026-06-21T12:16Z'), 40.4, -3.7).azimuth * Math.PI) / 180)).toBeLessThan(
      -0.9,
    );
  });
});
