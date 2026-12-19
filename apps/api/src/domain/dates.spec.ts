import { describe, expect, it } from 'vitest';
import {
  WEEKDAY_BITS,
  addDays,
  diffDays,
  eachDay,
  isIsoDate,
  isValidTimeZone,
  startOfWeek,
  todayIn,
  weekdayBit,
} from './dates.js';

describe('dates', () => {
  it('validates real calendar dates only', () => {
    expect(isIsoDate('2026-12-19')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('19/12/2026')).toBe(false);
    expect(isIsoDate(20261219)).toBe(false);
  });

  it('adds and diffs days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(diffDays('2026-12-01', '2027-01-01')).toBe(31);
    expect(diffDays('2026-12-10', '2026-12-01')).toBe(-9);
  });

  it('maps weekdays to Monday-first bits', () => {
    expect(weekdayBit('2026-12-14')).toBe(WEEKDAY_BITS.mon);
    expect(weekdayBit('2026-12-19')).toBe(WEEKDAY_BITS.sat);
    expect(weekdayBit('2026-12-20')).toBe(WEEKDAY_BITS.sun);
  });

  it('iterates inclusive ranges', () => {
    expect([...eachDay('2026-12-30', '2027-01-02')]).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect([...eachDay('2026-12-02', '2026-12-01')]).toEqual([]);
  });

  it('works out today in the writer\'s time zone', () => {
    const now = new Date('2026-12-19T20:30:00Z');
    expect(todayIn('UTC', now)).toBe('2026-12-19');
    expect(todayIn('Asia/Kuala_Lumpur', now)).toBe('2026-12-20');
    expect(todayIn('America/Los_Angeles', new Date('2026-12-20T03:00:00Z'))).toBe('2026-12-19');
  });

  it('recognises IANA time zones', () => {
    expect(isValidTimeZone('Europe/Lisbon')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus_Mons')).toBe(false);
  });

  it('finds the Monday of a week', () => {
    expect(startOfWeek('2026-12-19')).toBe('2026-12-14');
    expect(startOfWeek('2026-12-14')).toBe('2026-12-14');
    expect(startOfWeek('2026-12-20')).toBe('2026-12-14');
  });
});
