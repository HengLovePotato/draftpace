import { Link } from 'react-router';
import { useDashboard, useMe } from '../api/hooks';
import type { ProjectSummary } from '../api/types';
import { PaceBadge, StatusBadge } from '../components/Badges';
import { WeekBars } from '../components/Charts';
import { EmptyState, ErrorNote, Loading } from '../components/Feedback';
import { ProgressBar } from '../components/ProgressBar';
import { QuickLog } from '../components/QuickLog';
import {
  formatDate,
  formatLongDate,
  formatSigned,
  formatWords,
  greeting,
  relativeDay,
} from '../lib/format';

function TodayCard({ project, today }: { project: ProjectSummary; today: string }) {
  const { pace } = project;
  const met = pace.todayTarget > 0 && pace.todayRemaining === 0;
  return (
    <article className="card flex flex-col gap-4" aria-labelledby={`p-${project.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={`p-${project.id}`} className="truncate text-xl">
            <Link to={`/projects/${project.id}`} className="hover:underline">
              {project.title}
            </Link>
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            <StatusBadge status={project.status} />
            <span>
              Due {formatDate(project.deadline)} ({relativeDay(project.deadline, today)})
            </span>
          </div>
        </div>
        <PaceBadge status={pace.status} />
      </div>

      {pace.status === 'not_started' ? (
        <p className="text-sm text-muted">
          Starts {relativeDay(project.startDate, today)} at {formatWords(pace.dailyTarget)} words a
          writing day.
        </p>
      ) : pace.todayTarget > 0 ? (
        <div>
          <div className="flex items-baseline justify-between">
            <span className="num text-3xl">
              {formatWords(pace.writtenToday)}
              <span className="text-base text-muted"> / {formatWords(pace.todayTarget)}</span>
            </span>
            <span className={`text-sm font-medium ${met ? 'text-ahead' : 'text-muted'}`}>
              {met ? 'Done for today' : `${formatWords(pace.todayRemaining)} to go`}
            </span>
          </div>
          <div className="mt-2">
            <ProgressBar
              value={pace.writtenToday}
              max={pace.todayTarget}
              tone={met ? 'ahead' : 'accent'}
              label={`Today's words for ${project.title}`}
            />
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted">
          Rest day — no target today. Next writing days ask for {formatWords(pace.dailyTarget)}{' '}
          words.
        </p>
      )}

      <div className="grid grid-cols-3 gap-2 text-center text-xs text-muted">
        <div>
          <div className="num text-base text-ink">{pace.percentComplete}%</div>
          of {formatWords(project.targetWords)}
        </div>
        <div>
          <div className="num text-base text-ink">{pace.writingDaysLeft}</div>
          writing days left
        </div>
        <div>
          {pace.status === 'not_started' ? (
            <div className="num text-base text-ink">—</div>
          ) : (
            <div
              className={`num text-base ${pace.wordsAheadOfPlan >= 0 ? 'text-ahead' : 'text-behind'}`}
            >
              {formatSigned(pace.wordsAheadOfPlan)}
            </div>
          )}
          vs plan
        </div>
      </div>

      <QuickLog
        projectId={project.id}
        projectTitle={project.title}
        currentTotal={pace.totalWords}
      />
    </article>
  );
}

export function DashboardPage() {
  const me = useMe();
  const dashboard = useDashboard();
  if (dashboard.isPending) return <Loading />;
  if (dashboard.isError) return <ErrorNote error={dashboard.error} />;
  const d = dashboard.data;
  const user = me.data!;

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{formatLongDate(d.today)}</p>
          <h1 className="text-3xl sm:text-4xl">
            {greeting(user.timezone)}, {user.displayName}.
          </h1>
        </div>
        <Link to="/projects/new" className="btn-secondary">
          New project
        </Link>
      </section>

      <section className="grid gap-4 md:grid-cols-3" aria-label="Today at a glance">
        <div className="card md:col-span-1">
          <div className="text-xs font-medium tracking-wide text-muted uppercase">Today</div>
          {d.isDayOff ? (
            <p className="mt-2 text-lg">Day off. Enjoy it — your streak is safe.</p>
          ) : (
            <>
              <div className="num mt-1 text-4xl">
                {formatWords(d.wordsToday)}
                <span className="text-lg text-muted"> / {formatWords(d.todayTarget)}</span>
              </div>
              <div className="mt-3">
                <ProgressBar
                  value={d.wordsToday}
                  max={Math.max(1, d.todayTarget)}
                  tone={d.todayRemaining === 0 ? 'ahead' : 'accent'}
                  label="Words today across projects"
                />
              </div>
              <p className="mt-2 text-sm text-muted">
                {d.todayTarget === 0
                  ? 'No targets today.'
                  : d.todayRemaining === 0
                    ? 'Every target met today.'
                    : `${formatWords(d.todayRemaining)} words left across your projects.`}
              </p>
            </>
          )}
        </div>
        <div className="card">
          <div className="text-xs font-medium tracking-wide text-muted uppercase">Streak</div>
          <div className="num mt-1 text-4xl">
            {d.streak.current}
            <span className="text-lg text-muted"> {d.streak.current === 1 ? 'day' : 'days'}</span>
          </div>
          <p className={`mt-2 text-sm ${d.streak.atRisk ? 'font-medium text-warn' : 'text-muted'}`}>
            {d.streak.atRisk
              ? `Write ${formatWords(d.streakMinimum)} words today to keep it going.`
              : d.streak.todayMet
                ? 'Today counts. Nice.'
                : `Days with ${formatWords(d.streakMinimum)}+ words count.`}
          </p>
          <p className="mt-1 text-xs text-muted">Longest: {d.streak.longest} days</p>
        </div>
        <div className="card">
          <div className="flex items-baseline justify-between">
            <div className="text-xs font-medium tracking-wide text-muted uppercase">
              Last 7 days
            </div>
            <div className="text-xs text-muted">
              This week <span className="num text-sm text-ink">{formatWords(d.wordsThisWeek)}</span>
            </div>
          </div>
          <div className="mt-2">
            <WeekBars days={d.lastSevenDays} />
          </div>
        </div>
      </section>

      <section aria-labelledby="active-heading" className="space-y-3">
        <h2 id="active-heading" className="text-2xl">
          Active projects
        </h2>
        {d.activeProjects.length === 0 ? (
          <EmptyState title="Nothing on the desk yet">
            <Link to="/projects/new" className="font-semibold text-accent hover:underline">
              Start a project
            </Link>{' '}
            with a word target and a deadline, and Draftpace works out your daily pace.
          </EmptyState>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {d.activeProjects.map((p) => (
              <TodayCard key={p.id} project={p} today={d.today} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
