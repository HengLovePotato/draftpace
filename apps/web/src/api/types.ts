// Response shapes of the Draftpace API (see docs/openapi.yaml).

export type ProjectStatus =
  'PLANNING' | 'DRAFTING' | 'REVISING' | 'PAUSED' | 'COMPLETE' | 'ABANDONED';
export type ProjectKind = 'NOVEL' | 'SHORT_STORY' | 'NONFICTION' | 'THESIS' | 'SCRIPT' | 'OTHER';
export type ProjectAction =
  | 'start'
  | 'revise'
  | 'redraft'
  | 'complete'
  | 'pause'
  | 'resume'
  | 'abandon'
  | 'reopen'
  | 'revive';
export type PaceStatus =
  'done' | 'ahead' | 'on_track' | 'behind' | 'overdue' | 'not_started' | 'paused' | 'closed';

export interface User {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  streakMinimum: number;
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
  dailyTarget: number;
  todayTarget: number;
  todayRemaining: number;
  plannedByYesterday: number;
  wordsAheadOfPlan: number;
  averageDailyWords: number | null;
  projectedFinish: string | null;
  status: PaceStatus;
}

export interface ProjectSummary {
  id: string;
  title: string;
  kind: ProjectKind;
  status: ProjectStatus;
  targetWords: number;
  startingWords: number;
  startDate: string;
  deadline: string;
  writingDays: number;
  notes: string | null;
  completedAt: string | null;
  createdAt: string;
  availableActions: ProjectAction[];
  pace: Pace;
}

export interface ChartPoint {
  date: string;
  planned: number;
  actual: number | null;
}

export interface Milestone {
  id: string;
  projectId: string;
  title: string;
  targetWords: number;
  dueDate: string | null;
  reachedOn: string | null;
  state: 'reached' | 'upcoming' | 'late';
}

export interface ProjectDetail extends ProjectSummary {
  chart: ChartPoint[];
  milestones: Milestone[];
  today: string;
}

export interface Session {
  id: string;
  projectId: string;
  date: string;
  words: number;
  minutes: number | null;
  note: string | null;
  createdAt: string;
}

export interface Streak {
  current: number;
  longest: number;
  todayMet: boolean;
  atRisk: boolean;
  lastMetOn: string | null;
}

export interface Dashboard {
  today: string;
  isDayOff: boolean;
  streakMinimum: number;
  streak: Streak;
  wordsToday: number;
  todayTarget: number;
  todayRemaining: number;
  wordsThisWeek: number;
  lastSevenDays: { date: string; words: number; isDayOff: boolean }[];
  activeProjects: ProjectSummary[];
}

export interface Stats {
  year: number;
  totalWords: number;
  daysWritten: number;
  averagePerDayWritten: number;
  bestDay: { date: string; words: number } | null;
  longestStreak: number;
  byMonth: number[];
  byProject: { projectId: string; title: string; words: number }[];
  days: { date: string; words: number }[];
}

export interface DayOff {
  id: string;
  date: string;
  reason: string | null;
}

export interface ProjectInput {
  title: string;
  kind: ProjectKind;
  targetWords: number;
  startingWords: number;
  startDate: string;
  deadline: string;
  writingDays: number;
  notes: string | null;
}
