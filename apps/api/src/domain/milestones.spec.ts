import { describe, expect, it } from 'vitest';
import { milestoneReachDates } from './milestones.js';

const t = (iso: string) => new Date(iso);

describe('milestoneReachDates', () => {
  it('finds the first date the running total reaches each target', () => {
    const result = milestoneReachDates(
      '2026-12-01',
      0,
      [
        { date: '2026-12-01', words: 600, createdAt: t('2026-12-01T09:00:00Z') },
        { date: '2026-12-02', words: 600, createdAt: t('2026-12-02T09:00:00Z') },
        { date: '2026-12-03', words: 900, createdAt: t('2026-12-03T09:00:00Z') },
      ],
      [1000, 2000, 5000],
    );
    expect(result).toEqual(
      new Map([
        [1000, '2026-12-02'],
        [2000, '2026-12-03'],
        [5000, null],
      ]),
    );
  });

  it('counts starting words as reached on the start date', () => {
    const result = milestoneReachDates('2026-12-01', 1500, [], [1000, 2000]);
    expect(result.get(1000)).toBe('2026-12-01');
    expect(result.get(2000)).toBeNull();
  });

  it('orders sessions by date, then by creation time', () => {
    const result = milestoneReachDates(
      '2026-12-01',
      0,
      [
        { date: '2026-12-05', words: 1000, createdAt: t('2026-12-01T00:00:00Z') },
        { date: '2026-12-02', words: -200, createdAt: t('2026-12-02T12:00:00Z') },
        { date: '2026-12-02', words: 900, createdAt: t('2026-12-02T08:00:00Z') },
      ],
      [800],
    );
    // 900 first (08:00) reaches 800 on the 2nd, before the -200 cut at 12:00.
    expect(result.get(800)).toBe('2026-12-02');
  });

  it('clears a milestone that is no longer reached', () => {
    const result = milestoneReachDates(
      '2026-12-01',
      0,
      [
        { date: '2026-12-01', words: 500, createdAt: t('2026-12-01T09:00:00Z') },
        { date: '2026-12-02', words: -300, createdAt: t('2026-12-02T09:00:00Z') },
      ],
      [600],
    );
    expect(result.get(600)).toBeNull();
  });

  it('clamps sessions logged before the start date to the start date', () => {
    const result = milestoneReachDates(
      '2026-12-10',
      0,
      [{ date: '2026-12-08', words: 2000, createdAt: t('2026-12-08T09:00:00Z') }],
      [1000],
    );
    expect(result.get(1000)).toBe('2026-12-10');
  });
});
