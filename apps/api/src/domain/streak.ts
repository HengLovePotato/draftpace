/**
 * Writing streaks across all of a writer's projects.
 *
 *  - A day "counts" when the words logged that day (all projects together) reach the writer's
 *    streak minimum.
 *  - Days off are transparent: they neither extend nor break a streak.
 *  - Today is still in progress, so not having written yet today does not break the current
 *    streak; it only puts it "at risk".
 */
import { addDays, eachDay, type IsoDate } from './dates.js';

export interface StreakInput {
  /** Total words per date (any order, may include dates with 0 or negative totals). */
  dailyWords: ReadonlyMap<IsoDate, number>;
  daysOff: ReadonlySet<IsoDate>;
  minimum: number;
  today: IsoDate;
}

export interface Streak {
  current: number;
  longest: number;
  todayMet: boolean;
  atRisk: boolean;
  lastMetOn: IsoDate | null;
}

export function computeStreak({ dailyWords, daysOff, minimum, today }: StreakInput): Streak {
  const met = (d: IsoDate) => (dailyWords.get(d) ?? 0) >= Math.max(1, minimum);
  const pastDates = [...dailyWords.keys()].filter((d) => d <= today).sort();
  const todayMet = met(today);

  if (pastDates.length === 0) {
    return { current: 0, longest: 0, todayMet: false, atRisk: false, lastMetOn: null };
  }

  // Current streak: walk backwards from today (or yesterday if today is not done yet).
  let current = 0;
  const earliest = pastDates[0]!;
  for (let d = todayMet ? today : addDays(today, -1); d >= earliest; d = addDays(d, -1)) {
    if (daysOff.has(d)) continue;
    if (!met(d)) break;
    current++;
  }

  // Longest streak: walk forwards over the whole history.
  let longest = 0;
  let run = 0;
  let lastMetOn: IsoDate | null = null;
  for (const d of eachDay(earliest, today)) {
    if (daysOff.has(d)) continue;
    if (met(d)) {
      run++;
      lastMetOn = d;
      longest = Math.max(longest, run);
    } else if (d !== today) {
      run = 0;
    }
  }

  return {
    current,
    longest,
    todayMet,
    atRisk: !todayMet && current > 0 && !daysOff.has(today),
    lastMetOn,
  };
}
