/**
 * The pace planner: turns a project's target, deadline, writing days, days off and logged
 * sessions into today's word target, an ahead/behind verdict and a projected finish date.
 *
 * Rules (also documented in docs/ARCHITECTURE.md#pace-rules):
 *  - A "writing day" is a date whose weekday is in the project's writingDays mask and that is
 *    not one of the writer's days off.
 *  - Today's target is fixed at the start of the day: the words still needed when the day
 *    began, spread evenly over the writing days left (today included). Writing more today does
 *    not lower today's target; it lowers tomorrow's.
 *  - The plan line is linear across writing days from startDate to deadline. "Ahead" / "behind"
 *    compares the running total with where the plan stood at the end of yesterday, with one
 *    planned day's words of slack either way.
 *  - The projection uses the average words per writing day over the last 14 calendar days.
 */
import { addDays, eachDay, type IsoDate, maxDate, minDate, weekdayBit } from './dates.js';
import type { ProjectStatus } from './project-status.js';

export const PROJECTION_WINDOW_DAYS = 14;
const MAX_PROJECTION_DAYS = 3650;

export type PaceStatus =
  'done' | 'ahead' | 'on_track' | 'behind' | 'overdue' | 'not_started' | 'paused' | 'closed';

export interface SessionLike {
  date: IsoDate;
  words: number;
}

export interface PaceInput {
  targetWords: number;
  startingWords: number;
  startDate: IsoDate;
  deadline: IsoDate;
  writingDays: number;
  status: ProjectStatus;
  daysOff: ReadonlySet<IsoDate>;
  sessions: readonly SessionLike[];
  today: IsoDate;
}

export interface Pace {
  totalWords: number;
  remainingWords: number;
  percentComplete: number;
  writtenToday: number;
  totalWritingDays: number;
  writingDaysLeft: number;
  isWritingDayToday: boolean;
  plannedDailyWords: number;
  /** Words needed per remaining writing day, fixed at the start of today. */
  dailyTarget: number;
  /** dailyTarget if today is a writing day, otherwise 0. */
  todayTarget: number;
  todayRemaining: number;
  /** Where the plan line stood at the end of yesterday. */
  plannedByYesterday: number;
  /** Running total minus plannedByYesterday (positive = ahead). */
  wordsAheadOfPlan: number;
  averageDailyWords: number | null;
  projectedFinish: IsoDate | null;
  status: PaceStatus;
}

export interface ChartPoint {
  date: IsoDate;
  planned: number;
  actual: number | null;
}

export function isWritingDay(date: IsoDate, mask: number, daysOff: ReadonlySet<IsoDate>): boolean {
  return (mask & weekdayBit(date)) !== 0 && !daysOff.has(date);
}

/** Writing days between two dates, both inclusive. */
export function countWritingDays(
  from: IsoDate,
  to: IsoDate,
  mask: number,
  daysOff: ReadonlySet<IsoDate>,
): number {
  let n = 0;
  for (const d of eachDay(from, to)) if (isWritingDay(d, mask, daysOff)) n++;
  return n;
}

function sumWords(sessions: readonly SessionLike[], predicate: (d: IsoDate) => boolean): number {
  return sessions.reduce((sum, s) => (predicate(s.date) ? sum + s.words : sum), 0);
}

/** Planned running total at the end of `date` (linear over writing days). */
function plannedAt(input: PaceInput, totalWritingDays: number, date: IsoDate): number {
  const { startingWords, targetWords, startDate, deadline, writingDays, daysOff } = input;
  if (date < startDate) return startingWords;
  if (date >= deadline || totalWritingDays === 0)
    return date >= deadline ? targetWords : startingWords;
  const elapsed = countWritingDays(startDate, date, writingDays, daysOff);
  return Math.round(startingWords + ((targetWords - startingWords) * elapsed) / totalWritingDays);
}

export function projectFinish(
  remainingWords: number,
  averageDailyWords: number | null,
  from: IsoDate,
  mask: number,
  daysOff: ReadonlySet<IsoDate>,
): IsoDate | null {
  if (remainingWords <= 0) return from;
  if (!averageDailyWords || averageDailyWords <= 0 || mask === 0) return null;
  let daysNeeded = Math.ceil(remainingWords / averageDailyWords);
  for (let i = 0; i <= MAX_PROJECTION_DAYS; i++) {
    const d = addDays(from, i);
    if (isWritingDay(d, mask, daysOff) && --daysNeeded === 0) return d;
  }
  return null;
}

export function computePace(input: PaceInput): Pace {
  const { targetWords, startingWords, startDate, deadline, writingDays, daysOff, sessions, today } =
    input;

  const writtenToday = sumWords(sessions, (d) => d === today);
  const writtenBeforeToday = sumWords(sessions, (d) => d < today);
  const totalWords = startingWords + writtenBeforeToday + writtenToday;
  const remainingWords = Math.max(0, targetWords - totalWords);
  const remainingAtStartOfToday = Math.max(0, targetWords - startingWords - writtenBeforeToday);

  const totalWritingDays = countWritingDays(startDate, deadline, writingDays, daysOff);
  const firstCountedDay = maxDate(today, startDate);
  const writingDaysLeft =
    firstCountedDay > deadline
      ? 0
      : countWritingDays(firstCountedDay, deadline, writingDays, daysOff);
  const isWritingDayToday =
    today >= startDate && today <= deadline && isWritingDay(today, writingDays, daysOff);

  const plannedDailyWords =
    totalWritingDays > 0
      ? Math.ceil(Math.max(0, targetWords - startingWords) / totalWritingDays)
      : Math.max(0, targetWords - startingWords);
  const dailyTarget =
    writingDaysLeft > 0
      ? Math.ceil(remainingAtStartOfToday / writingDaysLeft)
      : remainingAtStartOfToday;
  const todayTarget = isWritingDayToday || today > deadline ? dailyTarget : 0;
  const todayRemaining = Math.max(0, todayTarget - writtenToday);

  const plannedByYesterday = plannedAt(input, totalWritingDays, addDays(today, -1));
  const wordsAheadOfPlan = totalWords - plannedByYesterday;

  // Average over the recent window, counting only writing days inside the project's span.
  const windowStart = maxDate(addDays(today, -(PROJECTION_WINDOW_DAYS - 1)), startDate);
  const windowEnd = today;
  const windowDays =
    windowStart <= windowEnd ? countWritingDays(windowStart, windowEnd, writingDays, daysOff) : 0;
  const windowWords = sumWords(sessions, (d) => d >= windowStart && d <= windowEnd);
  const averageDailyWords = windowDays > 0 ? Math.round(windowWords / windowDays) : null;

  const projectedFinish =
    remainingWords === 0
      ? (lastSessionDate(sessions) ?? today)
      : projectFinish(
          remainingWords,
          averageDailyWords,
          // Words already logged today are in the total, so the projection starts tomorrow.
          writtenToday !== 0 ? addDays(today, 1) : maxDate(today, startDate),
          writingDays,
          daysOff,
        );

  return {
    totalWords,
    remainingWords,
    percentComplete:
      targetWords > 0 ? Math.min(100, Math.floor((totalWords / targetWords) * 100)) : 0,
    writtenToday,
    totalWritingDays,
    writingDaysLeft,
    isWritingDayToday,
    plannedDailyWords,
    dailyTarget,
    todayTarget,
    todayRemaining,
    plannedByYesterday,
    wordsAheadOfPlan,
    averageDailyWords,
    projectedFinish,
    status: paceStatus(input, { totalWords, wordsAheadOfPlan, plannedDailyWords }),
  };
}

function lastSessionDate(sessions: readonly SessionLike[]): IsoDate | null {
  return sessions.reduce<IsoDate | null>(
    (max, s) => (max === null || s.date > max ? s.date : max),
    null,
  );
}

function paceStatus(
  input: PaceInput,
  p: { totalWords: number; wordsAheadOfPlan: number; plannedDailyWords: number },
): PaceStatus {
  if (input.status === 'COMPLETE' || input.status === 'ABANDONED') return 'closed';
  if (input.status === 'PAUSED') return 'paused';
  if (p.totalWords >= input.targetWords) return 'done';
  if (input.today < input.startDate) return 'not_started';
  if (input.today > input.deadline) return 'overdue';
  const slack = Math.max(1, p.plannedDailyWords);
  if (p.wordsAheadOfPlan >= slack) return 'ahead';
  if (p.wordsAheadOfPlan <= -slack) return 'behind';
  return 'on_track';
}

/** Burn-up chart series: the plan line for the whole project and the actual line up to today. */
export function burnUp(input: PaceInput): ChartPoint[] {
  const { startDate, deadline, today, sessions, startingWords, writingDays, daysOff } = input;
  const totalWritingDays = countWritingDays(startDate, deadline, writingDays, daysOff);
  const end = maxDate(deadline, minDate(today, addDays(deadline, 60)));
  const byDate = new Map<IsoDate, number>();
  let before = 0;
  for (const s of sessions) {
    if (s.date < startDate) before += s.words;
    else byDate.set(s.date, (byDate.get(s.date) ?? 0) + s.words);
  }
  const points: ChartPoint[] = [];
  let running = startingWords + before;
  for (const d of eachDay(startDate, end)) {
    running += byDate.get(d) ?? 0;
    points.push({
      date: d,
      planned: plannedAt(input, totalWritingDays, d),
      actual: d <= today ? running : null,
    });
  }
  return points;
}
