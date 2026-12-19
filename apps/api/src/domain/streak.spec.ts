import { describe, expect, it } from 'vitest';
import { computeStreak } from './streak.js';

function words(entries: Record<string, number>) {
  return new Map(Object.entries(entries));
}

const base = { daysOff: new Set<string>(), minimum: 100, today: '2026-12-19' };

describe('computeStreak', () => {
  it('is empty without any writing', () => {
    expect(computeStreak({ ...base, dailyWords: new Map() })).toEqual({
      current: 0,
      longest: 0,
      todayMet: false,
      atRisk: false,
      lastMetOn: null,
    });
  });

  it('counts consecutive days including today', () => {
    const s = computeStreak({
      ...base,
      dailyWords: words({ '2026-12-17': 300, '2026-12-18': 150, '2026-12-19': 100 }),
    });
    expect(s).toMatchObject({ current: 3, longest: 3, todayMet: true, atRisk: false });
  });

  it('does not break the streak before today is over, but flags it at risk', () => {
    const s = computeStreak({
      ...base,
      dailyWords: words({ '2026-12-17': 300, '2026-12-18': 150 }),
    });
    expect(s).toMatchObject({ current: 2, longest: 2, todayMet: false, atRisk: true });
    expect(s.lastMetOn).toBe('2026-12-18');
  });

  it('breaks on a missed day', () => {
    const s = computeStreak({
      ...base,
      dailyWords: words({
        '2026-12-14': 500,
        '2026-12-15': 500,
        '2026-12-16': 500,
        '2026-12-18': 200,
      }),
    });
    expect(s.current).toBe(1);
    expect(s.longest).toBe(3);
  });

  it('ignores days below the minimum', () => {
    const s = computeStreak({
      ...base,
      dailyWords: words({ '2026-12-17': 300, '2026-12-18': 99, '2026-12-19': 300 }),
    });
    expect(s.current).toBe(1);
    expect(s.longest).toBe(1);
  });

  it('treats days off as transparent', () => {
    const s = computeStreak({
      ...base,
      daysOff: new Set(['2026-12-16', '2026-12-17']),
      dailyWords: words({ '2026-12-15': 300, '2026-12-18': 300, '2026-12-19': 300 }),
    });
    expect(s.current).toBe(3);
    expect(s.longest).toBe(3);
  });

  it('is not at risk on a day off', () => {
    const s = computeStreak({
      ...base,
      daysOff: new Set(['2026-12-19']),
      dailyWords: words({ '2026-12-18': 300 }),
    });
    expect(s.current).toBe(1);
    expect(s.atRisk).toBe(false);
  });

  it('ignores future-dated totals', () => {
    const s = computeStreak({ ...base, dailyWords: words({ '2026-12-25': 900 }) });
    expect(s.current).toBe(0);
    expect(s.longest).toBe(0);
  });
});
