import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { errorMessage } from '../api/client';
import {
  useCreateMilestone,
  useDeleteMilestone,
  useDeleteProject,
  useDeleteSession,
  useLogSession,
  useProject,
  useSessions,
  useTransition,
} from '../api/hooks';
import type { ProjectAction, ProjectDetail } from '../api/types';
import { PaceBadge, StatusBadge } from '../components/Badges';
import { BurnUpChart } from '../components/Charts';
import { EmptyState, ErrorNote, Loading, Stat } from '../components/Feedback';
import { ProgressBar } from '../components/ProgressBar';
import {
  ACTION_LABELS,
  KIND_LABELS,
  describeWritingDays,
  formatDate,
  formatSigned,
  formatWords,
  relativeDay,
} from '../lib/format';

const PRIMARY_ACTIONS: ProjectAction[] = ['start', 'resume', 'complete', 'reopen', 'revive'];

function Actions({ project }: { project: ProjectDetail }) {
  const transition = useTransition(project.id);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {project.availableActions.map((action) =>
          action === 'abandon' ? (
            <button
              key={action}
              className="btn-danger"
              onClick={() => setConfirming(true)}
              disabled={transition.isPending}
            >
              {ACTION_LABELS[action]}
            </button>
          ) : (
            <button
              key={action}
              className={PRIMARY_ACTIONS.includes(action) ? 'btn-primary' : 'btn-secondary'}
              onClick={() => transition.mutate(action)}
              disabled={transition.isPending}
            >
              {ACTION_LABELS[action]}
            </button>
          ),
        )}
      </div>
      {confirming && (
        <div
          role="alertdialog"
          aria-label="Abandon project?"
          className="rounded-xl border border-behind/30 bg-behind-soft p-3 text-sm"
        >
          <p>Abandon this project? Its words stay in your stats and you can revive it later.</p>
          <div className="mt-2 flex gap-2">
            <button
              className="btn-danger"
              onClick={() =>
                transition.mutate('abandon', { onSettled: () => setConfirming(false) })
              }
            >
              Yes, abandon
            </button>
            <button className="btn-secondary" onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </div>
        </div>
      )}
      <ErrorNote error={transition.error} />
    </div>
  );
}

function LogForm({ project }: { project: ProjectDetail }) {
  const log = useLogSession(project.id);
  const [date, setDate] = useState(project.today);
  const [words, setWords] = useState('');
  const [minutes, setMinutes] = useState('');
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = Number(words.replace(/[,\s]/g, ''));
    if (!Number.isInteger(n) || n === 0)
      return setProblem('Enter the words written (use a minus sign for cuts).');
    const m = minutes ? Number(minutes) : null;
    if (m !== null && (!Number.isInteger(m) || m < 1 || m > 1440))
      return setProblem('Minutes must be 1–1440.');
    setProblem(null);
    log.mutate(
      { date, words: n, minutes: m, note: note.trim() || null },
      {
        onSuccess: () => {
          setWords('');
          setMinutes('');
          setNote('');
        },
        onError: (error) => setProblem(errorMessage(error)),
      },
    );
  }

  return (
    <form
      onSubmit={submit}
      className="grid grid-cols-2 gap-3 sm:grid-cols-[9.5rem_6rem_6rem_minmax(0,1fr)_auto] sm:items-end"
      aria-label="Log a session"
    >
      <div>
        <label className="label" htmlFor="log-date">
          Date
        </label>
        <input
          id="log-date"
          type="date"
          className="input"
          max={project.today}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="log-words">
          Words
        </label>
        <input
          id="log-words"
          className="input num"
          inputMode="numeric"
          value={words}
          onChange={(e) => setWords(e.target.value)}
          placeholder="650"
        />
      </div>
      <div>
        <label className="label" htmlFor="log-minutes">
          Minutes
        </label>
        <input
          id="log-minutes"
          className="input num"
          inputMode="numeric"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          placeholder="45"
        />
      </div>
      <div className="col-span-2 sm:col-span-1">
        <label className="label" htmlFor="log-note">
          Note
        </label>
        <input
          id="log-note"
          className="input"
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional"
        />
      </div>
      <button className="btn-primary col-span-2 sm:col-span-1" disabled={log.isPending}>
        {log.isPending ? 'Saving…' : 'Log'}
      </button>
      {problem && (
        <p role="alert" className="col-span-2 text-sm text-behind sm:col-span-5">
          {problem}
        </p>
      )}
    </form>
  );
}

function Sessions({ project }: { project: ProjectDetail }) {
  const sessions = useSessions(project.id);
  const remove = useDeleteSession(project.id);
  const [showAll, setShowAll] = useState(false);
  if (sessions.isPending) return <Loading label="Loading sessions…" />;
  if (sessions.isError) return <ErrorNote error={sessions.error} />;
  if (sessions.data.length === 0) return <p className="text-sm text-muted">No sessions yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted uppercase">
            <th className="py-2 pr-3 font-medium">Date</th>
            <th className="py-2 pr-3 text-right font-medium">Words</th>
            <th className="py-2 pr-3 text-right font-medium">Minutes</th>
            <th className="py-2 pr-3 font-medium">Note</th>
            <th className="py-2">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {(showAll ? sessions.data : sessions.data.slice(0, 12)).map((s) => (
            <tr key={s.id} className="border-b border-line/60">
              <td className="py-2 pr-3 whitespace-nowrap">{formatDate(s.date, true)}</td>
              <td className={`num py-2 pr-3 text-right ${s.words < 0 ? 'text-behind' : ''}`}>
                {formatSigned(s.words)}
              </td>
              <td className="num py-2 pr-3 text-right text-muted">{s.minutes ?? '—'}</td>
              <td className="py-2 pr-3 text-muted">{s.note}</td>
              <td className="py-2 text-right">
                <button
                  className="text-xs text-muted hover:text-behind"
                  onClick={() => remove.mutate(s.id)}
                  aria-label={`Delete session of ${formatDate(s.date)} (${formatSigned(s.words)} words)`}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {sessions.data.length > 12 && (
        <button
          className="mt-3 text-sm font-medium text-accent hover:underline"
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll ? 'Show fewer' : `Show all ${sessions.data.length} sessions`}
        </button>
      )}
    </div>
  );
}

function Milestones({ project }: { project: ProjectDetail }) {
  const create = useCreateMilestone(project.id);
  const remove = useDeleteMilestone(project.id);
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [due, setDue] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate(
      { title: title.trim(), targetWords: Number(target), dueDate: due || null },
      {
        onSuccess: () => {
          setTitle('');
          setTarget('');
          setDue('');
        },
      },
    );
  }

  return (
    <div className="space-y-4">
      {project.milestones.length === 0 ? (
        <p className="text-sm text-muted">
          Break the target into checkpoints, like “end of act one”.
        </p>
      ) : (
        <ol className="space-y-2">
          {project.milestones.map((m) => (
            <li key={m.id} className="flex items-center gap-3">
              <span
                aria-hidden
                className={`h-3 w-3 shrink-0 rounded-full border-2 ${
                  m.state === 'reached'
                    ? 'border-ahead bg-ahead'
                    : m.state === 'late'
                      ? 'border-behind'
                      : 'border-line'
                }`}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{m.title}</div>
                <div className="text-xs text-muted">
                  <span className="num">{formatWords(m.targetWords)}</span> words
                  {m.reachedOn
                    ? ` · reached ${formatDate(m.reachedOn)}`
                    : m.dueDate
                      ? ` · due ${formatDate(m.dueDate)} (${relativeDay(m.dueDate, project.today)})`
                      : ''}
                  {m.state === 'late' && <span className="font-semibold text-behind"> · late</span>}
                </div>
              </div>
              <button
                className="text-xs text-muted hover:text-behind"
                onClick={() => remove.mutate(m.id)}
                aria-label={`Delete milestone ${m.title}`}
              >
                Delete
              </button>
            </li>
          ))}
        </ol>
      )}
      <form onSubmit={submit} className="grid grid-cols-2 gap-2" aria-label="Add a milestone">
        <input
          aria-label="Milestone title"
          className="input col-span-2"
          placeholder="Milestone"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={120}
        />
        <input
          aria-label="Milestone words"
          className="input num"
          inputMode="numeric"
          placeholder="Words"
          value={target}
          onChange={(e) => setTarget(e.target.value.replace(/[^\d]/g, ''))}
          required
        />
        <input
          aria-label="Milestone due date"
          type="date"
          className="input"
          value={due}
          onChange={(e) => setDue(e.target.value)}
        />
        <button className="btn-secondary col-span-2" disabled={create.isPending}>
          Add milestone
        </button>
      </form>
      <ErrorNote error={create.error} />
    </div>
  );
}

export function ProjectPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const project = useProject(id);
  const remove = useDeleteProject();
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (project.isPending) return <Loading />;
  if (project.isError)
    return (
      <EmptyState title="Project not found">
        <Link className="font-semibold text-accent hover:underline" to="/projects">
          Back to projects
        </Link>
      </EmptyState>
    );
  const p = project.data;
  const { pace } = p;
  const canLog = ['PLANNING', 'DRAFTING', 'REVISING'].includes(p.status);
  const lateProjection = pace.projectedFinish !== null && pace.projectedFinish > p.deadline;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/projects" className="text-sm text-muted hover:text-ink">
          ← Projects
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-3xl sm:text-4xl">{p.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
              <StatusBadge status={p.status} />
              <PaceBadge status={pace.status} />
              <span>
                {KIND_LABELS[p.kind]} · {describeWritingDays(p.writingDays)} ·{' '}
                {formatDate(p.startDate)} → {formatDate(p.deadline, true)}
              </span>
            </div>
          </div>
          <Link to={`/projects/${p.id}/edit`} className="btn-secondary">
            Edit
          </Link>
        </div>
        {p.notes && <p className="mt-3 max-w-3xl text-sm text-muted">{p.notes}</p>}
      </div>

      <Actions project={p} />

      <section aria-label="Progress" className="card space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="num text-3xl">
            {formatWords(pace.totalWords)}
            <span className="text-lg text-muted"> / {formatWords(p.targetWords)} words</span>
          </span>
          <span className="text-sm text-muted">{pace.percentComplete}% complete</span>
        </div>
        <ProgressBar value={pace.totalWords} max={p.targetWords} label="Project progress" />
        <BurnUpChart points={p.chart} target={p.targetWords} today={p.today} />
      </section>

      <section aria-label="Pace" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label="Today's target"
          value={formatWords(pace.todayTarget)}
          hint={
            pace.todayTarget
              ? `${formatWords(pace.writtenToday)} written today`
              : 'Not a writing day'
          }
        />
        <Stat
          label="Daily pace needed"
          value={formatWords(pace.dailyTarget)}
          hint={`Planned ${formatWords(pace.plannedDailyWords)} at the start`}
        />
        <Stat
          label="Versus plan"
          value={
            <span className={pace.wordsAheadOfPlan >= 0 ? 'text-ahead' : 'text-behind'}>
              {formatSigned(pace.wordsAheadOfPlan)}
            </span>
          }
          hint={`${pace.writingDaysLeft} of ${pace.totalWritingDays} writing days left`}
        />
        <Stat
          label="Projected finish"
          value={pace.projectedFinish ? formatDate(pace.projectedFinish) : '—'}
          hint={
            pace.averageDailyWords ? (
              <span className={lateProjection ? 'text-behind' : ''}>
                {formatWords(pace.averageDailyWords)}/day lately
                {lateProjection ? ' · after the deadline' : ''}
              </span>
            ) : (
              'Log a few sessions to see this'
            )
          }
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="sessions-heading" className="card space-y-4">
          <h2 id="sessions-heading" className="text-xl">
            Sessions
          </h2>
          {canLog ? (
            <LogForm project={p} />
          ) : (
            <p className="rounded-xl bg-paper px-3 py-2 text-sm text-muted">
              This project is {p.status.toLowerCase()}.{' '}
              {p.status === 'PAUSED'
                ? 'Resume it'
                : p.status === 'COMPLETE'
                  ? 'Reopen it'
                  : 'Revive it'}{' '}
              to log words.
            </p>
          )}
          <Sessions project={p} />
        </section>
        <section aria-labelledby="milestones-heading" className="card space-y-4">
          <h2 id="milestones-heading" className="text-xl">
            Milestones
          </h2>
          <Milestones project={p} />
        </section>
      </div>

      <section className="border-t border-line pt-4">
        {confirmDelete ? (
          <div
            role="alertdialog"
            aria-label="Delete project?"
            className="flex flex-wrap items-center gap-3 text-sm"
          >
            <span>Delete “{p.title}” and all its sessions for good?</span>
            <button
              className="btn-danger"
              onClick={() =>
                remove.mutate(p.id, { onSuccess: () => navigate('/projects', { replace: true }) })
              }
            >
              Delete forever
            </button>
            <button className="btn-secondary" onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button
            className="text-sm text-muted hover:text-behind"
            onClick={() => setConfirmDelete(true)}
          >
            Delete project…
          </button>
        )}
        <ErrorNote error={remove.error} />
      </section>
    </div>
  );
}
