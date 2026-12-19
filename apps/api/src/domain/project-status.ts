/**
 * Project lifecycle state machine.
 *
 *   PLANNING --start--> DRAFTING --revise--> REVISING --complete--> COMPLETE
 *                          ^   \--complete-->/  |  ^                   |
 *                          |                    |  +------reopen-------+
 *                          +-----redraft--------+
 *   PLANNING | DRAFTING | REVISING --pause--> PAUSED --resume--> (the status it was paused from)
 *   PLANNING | DRAFTING | REVISING | PAUSED --abandon--> ABANDONED --revive--> PLANNING
 *
 * Logging words is allowed while PLANNING (which starts the draft), DRAFTING or REVISING.
 */

export const PROJECT_STATUSES = [
  'PLANNING',
  'DRAFTING',
  'REVISING',
  'PAUSED',
  'COMPLETE',
  'ABANDONED',
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_ACTIONS = [
  'start',
  'revise',
  'redraft',
  'complete',
  'pause',
  'resume',
  'abandon',
  'reopen',
  'revive',
] as const;
export type ProjectAction = (typeof PROJECT_ACTIONS)[number];

const ACTIVE: readonly ProjectStatus[] = ['PLANNING', 'DRAFTING', 'REVISING'];

const RULES: Record<ProjectAction, { from: readonly ProjectStatus[]; to: ProjectStatus | 'resume' }> =
  {
    start: { from: ['PLANNING'], to: 'DRAFTING' },
    revise: { from: ['DRAFTING'], to: 'REVISING' },
    redraft: { from: ['REVISING'], to: 'DRAFTING' },
    complete: { from: ['DRAFTING', 'REVISING'], to: 'COMPLETE' },
    pause: { from: ACTIVE, to: 'PAUSED' },
    resume: { from: ['PAUSED'], to: 'resume' },
    abandon: { from: [...ACTIVE, 'PAUSED'], to: 'ABANDONED' },
    reopen: { from: ['COMPLETE'], to: 'REVISING' },
    revive: { from: ['ABANDONED'], to: 'PLANNING' },
  };

export interface LifecycleState {
  status: ProjectStatus;
  resumeStatus: ProjectStatus | null;
  completedAt: Date | null;
}

export class InvalidTransitionError extends Error {
  constructor(
    readonly action: ProjectAction,
    readonly from: ProjectStatus,
  ) {
    super(`Cannot ${action} a project that is ${from.toLowerCase()}.`);
    this.name = 'InvalidTransitionError';
  }
}

export function availableActions(status: ProjectStatus): ProjectAction[] {
  return PROJECT_ACTIONS.filter((action) => RULES[action].from.includes(status));
}

export function applyTransition(
  state: LifecycleState,
  action: ProjectAction,
  now: Date = new Date(),
): LifecycleState {
  const rule = RULES[action];
  if (!rule.from.includes(state.status)) throw new InvalidTransitionError(action, state.status);

  const to: ProjectStatus = rule.to === 'resume' ? (state.resumeStatus ?? 'DRAFTING') : rule.to;
  return {
    status: to,
    resumeStatus: action === 'pause' ? state.status : null,
    completedAt: to === 'COMPLETE' ? now : null,
  };
}

/** Whether new words can be logged against a project in this status. */
export function canLogWords(status: ProjectStatus): boolean {
  return ACTIVE.includes(status);
}

/** Logging the first words on a planned project starts the draft. */
export function statusAfterLogging(status: ProjectStatus): ProjectStatus {
  return status === 'PLANNING' ? 'DRAFTING' : status;
}

/** Statuses that count toward "today" on the dashboard and pace warnings. */
export function isActive(status: ProjectStatus): boolean {
  return ACTIVE.includes(status);
}
