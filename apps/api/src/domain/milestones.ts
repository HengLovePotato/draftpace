/**
 * Milestone reach dates are derived data: whenever sessions change, the date on which the
 * running total first reached each milestone is recalculated from scratch. Editing or deleting
 * a session can therefore move a reach date or clear it again.
 */
import type { IsoDate } from './dates.js';

export interface OrderedSession {
  date: IsoDate;
  words: number;
  createdAt: Date;
}

export function milestoneReachDates(
  startDate: IsoDate,
  startingWords: number,
  sessions: readonly OrderedSession[],
  targets: readonly number[],
): Map<number, IsoDate | null> {
  const result = new Map<number, IsoDate | null>(targets.map((t) => [t, null]));
  const pending = new Set(targets);

  for (const t of targets) {
    if (startingWords >= t) {
      result.set(t, startDate);
      pending.delete(t);
    }
  }

  const ordered = [...sessions].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.getTime() - b.createdAt.getTime(),
  );
  let running = startingWords;
  for (const s of ordered) {
    if (pending.size === 0) break;
    running += s.words;
    for (const t of pending) {
      if (running >= t) {
        result.set(t, s.date < startDate ? startDate : s.date);
        pending.delete(t);
      }
    }
  }
  return result;
}
