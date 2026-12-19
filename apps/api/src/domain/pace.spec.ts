import { describe, expect, it } from 'vitest';
import { ALL_DAYS, WEEKDAYS_ONLY, addDays, eachDay } from './dates.js';
import { burnUp, computePace, countWritingDays, isWritingDay, type PaceInput } from './pace.js';

const NONE = new Set<string>();

// 2026-12-01 is a Tuesday; 2026-12-14 is a Monday.
function input(overrides: Partial<PaceInput> = {}): PaceInput {
  return {
    targetWords: 10_000,
    startingWords: 0,
    startDate: '2026-12-01',
    deadline: '2026-12-10',
    writingDays: ALL_DAYS,
    status: 'DRAFTING',
    daysOff: NONE,
    sessions: [],
    today: '2026-12-01',
    ...overrides,
  };
}

function daily(from: string, to: string, words: number) {
  return [...eachDay(from, to)].map((date) => ({ date, words }));
}

describe('writing days', () => {
  it('respects the weekday mask and days off', () => {
    expect(isWritingDay('2026-12-19', WEEKDAYS_ONLY, NONE)).toBe(false); // Saturday
    expect(isWritingDay('2026-12-18', WEEKDAYS_ONLY, NONE)).toBe(true); // Friday
    expect(isWritingDay('2026-12-18', WEEKDAYS_ONLY, new Set(['2026-12-18']))).toBe(false);
  });

  it('counts inclusive ranges', () => {
    expect(countWritingDays('2026-12-14', '2026-12-27', WEEKDAYS_ONLY, NONE)).toBe(10);
    expect(countWritingDays('2026-12-14', '2026-12-27', ALL_DAYS, NONE)).toBe(14);
    expect(countWritingDays('2026-12-14', '2026-12-13', ALL_DAYS, NONE)).toBe(0);
  });
});

describe('computePace', () => {
  it('spreads the target evenly on day one', () => {
    const pace = computePace(input());
    expect(pace.totalWritingDays).toBe(10);
    expect(pace.plannedDailyWords).toBe(1000);
    expect(pace.dailyTarget).toBe(1000);
    expect(pace.todayTarget).toBe(1000);
    expect(pace.todayRemaining).toBe(1000);
    expect(pace.status).toBe('on_track');
  });

  it('raises the daily target when the writer falls behind', () => {
    const pace = computePace(
      input({ today: '2026-12-06', sessions: daily('2026-12-01', '2026-12-03', 1000) }),
    );
    expect(pace.totalWords).toBe(3000);
    expect(pace.writingDaysLeft).toBe(5);
    expect(pace.dailyTarget).toBe(1400);
    expect(pace.plannedByYesterday).toBe(5000);
    expect(pace.wordsAheadOfPlan).toBe(-2000);
    expect(pace.status).toBe('behind');
  });

  it('keeps today fixed: writing more today lowers tomorrow, not today', () => {
    const pace = computePace(
      input({
        today: '2026-12-06',
        sessions: [...daily('2026-12-01', '2026-12-03', 1000), { date: '2026-12-06', words: 2000 }],
      }),
    );
    expect(pace.dailyTarget).toBe(1400);
    expect(pace.writtenToday).toBe(2000);
    expect(pace.todayRemaining).toBe(0);
    expect(pace.remainingWords).toBe(5000);
    expect(pace.status).toBe('on_track');
  });

  it('marks a writer ahead when a full planned day is banked', () => {
    const pace = computePace(
      input({ today: '2026-12-03', sessions: daily('2026-12-01', '2026-12-02', 2000) }),
    );
    expect(pace.wordsAheadOfPlan).toBe(2000);
    expect(pace.status).toBe('ahead');
    expect(pace.dailyTarget).toBe(750); // 6000 left over 8 days
  });

  it('gives no target on a rest day and only counts scheduled days', () => {
    const pace = computePace(
      input({
        startDate: '2026-12-14',
        deadline: '2026-12-27',
        writingDays: WEEKDAYS_ONLY,
        today: '2026-12-19', // Saturday
      }),
    );
    expect(pace.totalWritingDays).toBe(10);
    expect(pace.isWritingDayToday).toBe(false);
    expect(pace.todayTarget).toBe(0);
    expect(pace.writingDaysLeft).toBe(5);
    expect(pace.dailyTarget).toBe(2000);
  });

  it('treats days off as non-writing days', () => {
    const pace = computePace(
      input({
        startDate: '2026-12-14',
        deadline: '2026-12-27',
        writingDays: WEEKDAYS_ONLY,
        daysOff: new Set(['2026-12-24', '2026-12-25']),
        today: '2026-12-21',
      }),
    );
    expect(pace.totalWritingDays).toBe(8);
    expect(pace.writingDaysLeft).toBe(3);
  });

  it('counts starting words toward the target', () => {
    const pace = computePace(input({ startingWords: 4000 }));
    expect(pace.totalWords).toBe(4000);
    expect(pace.plannedDailyWords).toBe(600);
    expect(pace.percentComplete).toBe(40);
  });

  it('is done once the target is reached', () => {
    const pace = computePace(
      input({ today: '2026-12-05', sessions: [{ date: '2026-12-04', words: 10_500 }] }),
    );
    expect(pace.status).toBe('done');
    expect(pace.remainingWords).toBe(0);
    expect(pace.percentComplete).toBe(100);
    expect(pace.projectedFinish).toBe('2026-12-04');
  });

  it('is overdue after the deadline and asks for everything that is left', () => {
    const pace = computePace(
      input({ today: '2026-12-12', sessions: [{ date: '2026-12-02', words: 4000 }] }),
    );
    expect(pace.status).toBe('overdue');
    expect(pace.writingDaysLeft).toBe(0);
    expect(pace.dailyTarget).toBe(6000);
    expect(pace.todayTarget).toBe(6000);
  });

  it('is not started before the start date', () => {
    const pace = computePace(input({ today: '2026-11-28' }));
    expect(pace.status).toBe('not_started');
    expect(pace.todayTarget).toBe(0);
    expect(pace.writingDaysLeft).toBe(10);
  });

  it('reports paused and closed projects without a verdict', () => {
    expect(computePace(input({ status: 'PAUSED' })).status).toBe('paused');
    expect(computePace(input({ status: 'COMPLETE' })).status).toBe('closed');
    expect(computePace(input({ status: 'ABANDONED' })).status).toBe('closed');
  });

  it('projects a finish date from the recent average', () => {
    const pace = computePace(
      input({
        deadline: '2026-12-31',
        today: '2026-12-14',
        sessions: daily('2026-12-01', '2026-12-14', 500),
      }),
    );
    expect(pace.averageDailyWords).toBe(500);
    expect(pace.remainingWords).toBe(3000);
    // Today is already logged, so six more writing days from tomorrow.
    expect(pace.projectedFinish).toBe('2026-12-20');
  });

  it('starts the projection today when nothing is logged yet today', () => {
    const pace = computePace(
      input({
        deadline: '2026-12-31',
        today: '2026-12-15',
        sessions: daily('2026-12-02', '2026-12-14', 700),
      }),
    );
    expect(pace.averageDailyWords).toBe(650); // 9100 over 14 days
    expect(pace.projectedFinish).toBe(addDays('2026-12-15', 1)); // 900 left: two days
  });

  it('has no projection without recent writing', () => {
    const pace = computePace(input({ today: '2026-12-05' }));
    expect(pace.averageDailyWords).toBe(0);
    expect(pace.projectedFinish).toBeNull();
  });
});

describe('burnUp', () => {
  it('draws the plan to the deadline and the actual line to today', () => {
    const points = burnUp(
      input({ today: '2026-12-03', sessions: daily('2026-12-01', '2026-12-03', 800) }),
    );
    expect(points).toHaveLength(10);
    expect(points[0]).toEqual({ date: '2026-12-01', planned: 1000, actual: 800 });
    expect(points[2]).toEqual({ date: '2026-12-03', planned: 3000, actual: 2400 });
    expect(points[3]?.actual).toBeNull();
    expect(points.at(-1)?.planned).toBe(10_000);
  });

  it('keeps drawing the actual line past an overdue deadline', () => {
    const points = burnUp(input({ today: '2026-12-12' }));
    expect(points).toHaveLength(12);
    expect(points.at(-1)).toEqual({ date: '2026-12-12', planned: 10_000, actual: 0 });
  });
});
