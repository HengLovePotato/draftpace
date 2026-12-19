import { describe, expect, it } from 'vitest';
import {
  describeWritingDays,
  formatDate,
  formatSigned,
  formatWords,
  greeting,
  relativeDay,
  todayIn,
} from './format';

describe('format helpers', () => {
  it('formats word counts', () => {
    expect(formatWords(80000)).toBe('80,000');
    expect(formatSigned(1250)).toBe('+1,250');
    expect(formatSigned(-300)).toBe('−300');
    expect(formatSigned(0)).toBe('0');
  });

  it('formats ISO dates without time-zone drift', () => {
    expect(formatDate('2026-12-19')).toBe('Dec 19');
    expect(formatDate('2027-01-01', true)).toBe('Jan 1, 2027');
  });

  it('describes relative days', () => {
    expect(relativeDay('2026-12-19', '2026-12-19')).toBe('today');
    expect(relativeDay('2026-12-20', '2026-12-19')).toBe('tomorrow');
    expect(relativeDay('2026-12-18', '2026-12-19')).toBe('yesterday');
    expect(relativeDay('2027-01-01', '2026-12-19')).toBe('in 13 days');
    expect(relativeDay('2026-12-09', '2026-12-19')).toBe('10 days ago');
  });

  it('describes writing-day masks', () => {
    expect(describeWritingDays(127)).toBe('Every day');
    expect(describeWritingDays(31)).toBe('Weekdays');
    expect(describeWritingDays(63)).toBe('Mon–Sat');
    expect(describeWritingDays(1 | 4 | 16)).toBe('Mon, Wed, Fri');
    expect(describeWritingDays(96)).toBe('Weekends');
  });

  it('knows today and the time of day in a time zone', () => {
    const now = new Date('2026-12-19T20:30:00Z');
    expect(todayIn('Asia/Kuala_Lumpur', now)).toBe('2026-12-20');
    expect(greeting('Asia/Kuala_Lumpur', now)).toBe('Writing late');
    expect(greeting('UTC', now)).toBe('Good evening');
    expect(greeting('America/New_York', now)).toBe('Good afternoon');
  });
});
