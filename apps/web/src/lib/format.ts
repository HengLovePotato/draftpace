import type { PaceStatus, ProjectAction, ProjectKind, ProjectStatus } from '../api/types';

const numberFormat = new Intl.NumberFormat('en-US');

export function formatWords(n: number): string {
  return numberFormat.format(n);
}

export function formatSigned(n: number): string {
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${numberFormat.format(Math.abs(n))}`;
}

/** Formats a YYYY-MM-DD date without shifting it through the browser's time zone. */
export function formatDate(iso: string, withYear = false): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  });
}

export function formatLongDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function weekdayShort(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
  });
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export function relativeDay(iso: string, today: string): string {
  const d = daysBetween(today, iso);
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d === -1) return 'yesterday';
  return d > 0 ? `in ${d} days` : `${-d} days ago`;
}

/** Today's date in an IANA time zone (mirrors the API's todayIn). */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function greeting(timeZone: string, now: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(now),
  );
  if (hour < 5) return 'Writing late';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export const WEEKDAYS = [
  { bit: 1, short: 'Mon', letter: 'M' },
  { bit: 2, short: 'Tue', letter: 'T' },
  { bit: 4, short: 'Wed', letter: 'W' },
  { bit: 8, short: 'Thu', letter: 'T' },
  { bit: 16, short: 'Fri', letter: 'F' },
  { bit: 32, short: 'Sat', letter: 'S' },
  { bit: 64, short: 'Sun', letter: 'S' },
] as const;

export function describeWritingDays(mask: number): string {
  if (mask === 127) return 'Every day';
  if (mask === 31) return 'Weekdays';
  if (mask === 96) return 'Weekends';
  const days = WEEKDAYS.filter((d) => mask & d.bit);
  // A contiguous run of three or more reads better as a range (Mon–Sat).
  const first = WEEKDAYS.findIndex((d) => mask & d.bit);
  const contiguous = days.length >= 3 && days.every((d) => d === WEEKDAYS[first + days.indexOf(d)]);
  if (contiguous) return `${days[0]!.short}–${days.at(-1)!.short}`;
  return days.map((d) => d.short).join(', ');
}

export const PACE_LABELS: Record<PaceStatus, string> = {
  done: 'Target reached',
  ahead: 'Ahead',
  on_track: 'On track',
  behind: 'Behind',
  overdue: 'Past deadline',
  not_started: 'Not started',
  paused: 'Paused',
  closed: 'Closed',
};

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  PLANNING: 'Planning',
  DRAFTING: 'Drafting',
  REVISING: 'Revising',
  PAUSED: 'Paused',
  COMPLETE: 'Complete',
  ABANDONED: 'Abandoned',
};

export const KIND_LABELS: Record<ProjectKind, string> = {
  NOVEL: 'Novel',
  SHORT_STORY: 'Short fiction',
  NONFICTION: 'Nonfiction',
  THESIS: 'Thesis',
  SCRIPT: 'Script',
  OTHER: 'Other',
};

export const ACTION_LABELS: Record<ProjectAction, string> = {
  start: 'Start drafting',
  revise: 'Move to revising',
  redraft: 'Back to drafting',
  complete: 'Mark complete',
  pause: 'Pause',
  resume: 'Resume',
  abandon: 'Abandon',
  reopen: 'Reopen',
  revive: 'Revive',
};
