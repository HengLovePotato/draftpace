import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { ProjectSummaryDto } from '../projects/projects.dto.js';

export class StreakDto {
  /** Consecutive counted days up to today (or yesterday while today is still open). */
  current: number;
  longest: number;
  todayMet: boolean;
  /** True when a streak is running and today's minimum is not met yet. */
  atRisk: boolean;
  lastMetOn: string | null;
}

export class DayTotalDto {
  date: string;
  words: number;
}

export class WeekDayDto extends DayTotalDto {
  isDayOff: boolean;
}

/** Daily figures (streak, last seven days, wordsToday) count words written; cuts are not subtracted. */
export class DashboardDto {
  /** Today in the writer's time zone. */
  today: string;
  isDayOff: boolean;
  streakMinimum: number;
  streak: StreakDto;
  wordsToday: number;
  /** Sum of today's targets across active projects. */
  todayTarget: number;
  todayRemaining: number;
  /** Monday to today. */
  wordsThisWeek: number;
  /** The last seven days, oldest first. */
  lastSevenDays: WeekDayDto[];
  /** PLANNING, DRAFTING and REVISING projects, nearest deadline first. */
  activeProjects: ProjectSummaryDto[];
}

export class StatsQuery {
  /** Defaults to the current year. @example 2026 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;
}

export class ProjectWordsDto {
  projectId: string;
  title: string;
  words: number;
}

/** Stats count words written (positive sessions); cuts are not subtracted. */
export class StatsDto {
  year: number;
  /** Words written in the year (cuts not subtracted). */
  totalWords: number;
  daysWritten: number;
  averagePerDayWritten: number;
  bestDay: DayTotalDto | null;
  longestStreak: number;
  /** Twelve monthly totals, January first. */
  byMonth: number[];
  byProject: ProjectWordsDto[];
  /** Every date with words written, for the heatmap. */
  days: DayTotalDto[];
}
