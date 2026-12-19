import type { PaceStatus, ProjectStatus } from '../api/types';
import { PACE_LABELS, STATUS_LABELS } from '../lib/format';

const PACE_TONES: Record<PaceStatus, string> = {
  done: 'bg-ahead-soft text-ahead',
  ahead: 'bg-ahead-soft text-ahead',
  on_track: 'bg-accent-soft text-accent',
  behind: 'bg-behind-soft text-behind',
  overdue: 'bg-behind-soft text-behind',
  not_started: 'bg-paper text-muted border border-line',
  paused: 'bg-warn-soft text-warn',
  closed: 'bg-paper text-muted border border-line',
};

const STATUS_TONES: Record<ProjectStatus, string> = {
  PLANNING: 'border-line text-muted',
  DRAFTING: 'border-accent/30 text-accent',
  REVISING: 'border-[#7a4f9a]/30 text-[#6a3f8a]',
  PAUSED: 'border-warn/30 text-warn',
  COMPLETE: 'border-ahead/30 text-ahead',
  ABANDONED: 'border-line text-muted line-through',
};

export function PaceBadge({ status }: { status: PaceStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${PACE_TONES[status]}`}
    >
      {PACE_LABELS[status]}
    </span>
  );
}

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border bg-card px-2.5 py-0.5 text-xs font-medium ${STATUS_TONES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
