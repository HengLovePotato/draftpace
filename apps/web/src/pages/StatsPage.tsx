import { useState } from 'react';
import { useDashboard, useStats } from '../api/hooks';
import { Heatmap } from '../components/Charts';
import { ErrorNote, Loading, Stat } from '../components/Feedback';
import { formatDate, formatWords } from '../lib/format';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function StatsPage() {
  const dashboard = useDashboard();
  const currentYear = Number((dashboard.data?.today ?? new Date().toISOString()).slice(0, 4));
  const [chosen, setChosen] = useState<number | null>(null);
  const year = chosen ?? currentYear;
  const stats = useStats(year);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl">Stats</h1>
        <div className="flex items-center gap-2" aria-label="Choose year">
          <button
            className="btn-secondary px-3"
            onClick={() => setChosen(year - 1)}
            aria-label="Previous year"
          >
            ←
          </button>
          <span className="num w-14 text-center text-xl">{year}</span>
          <button
            className="btn-secondary px-3"
            onClick={() => setChosen(year + 1)}
            disabled={year >= currentYear}
            aria-label="Next year"
          >
            →
          </button>
        </div>
      </div>

      {stats.isPending ? (
        <Loading />
      ) : stats.isError ? (
        <ErrorNote error={stats.error} />
      ) : (
        <>
          <section aria-label="Totals" className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Words written" value={formatWords(stats.data.totalWords)} />
            <Stat
              label="Days written"
              value={stats.data.daysWritten}
              hint={`${formatWords(stats.data.averagePerDayWritten)} words on an average day`}
            />
            <Stat
              label="Best day"
              value={stats.data.bestDay ? formatWords(stats.data.bestDay.words) : '—'}
              hint={stats.data.bestDay ? formatDate(stats.data.bestDay.date, true) : undefined}
            />
            <Stat label="Longest streak" value={`${stats.data.longestStreak} days`} />
          </section>

          <section aria-labelledby="heatmap-heading" className="card space-y-3">
            <h2 id="heatmap-heading" className="text-xl">
              Every writing day
            </h2>
            <Heatmap year={year} days={stats.data.days} />
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <section aria-labelledby="months-heading" className="card space-y-3">
              <h2 id="months-heading" className="text-xl">
                By month
              </h2>
              <ul className="space-y-1.5">
                {stats.data.byMonth.map((words, i) => {
                  const max = Math.max(1, ...stats.data.byMonth);
                  return (
                    <li
                      key={MONTHS[i]}
                      className="grid grid-cols-[2.5rem_1fr_4.5rem] items-center gap-2 text-sm"
                    >
                      <span className="text-muted">{MONTHS[i]}</span>
                      <span className="h-2.5 rounded-full bg-line/70">
                        <span
                          className="block h-full rounded-full bg-accent"
                          style={{ width: `${(Math.max(0, words) / max) * 100}%` }}
                        />
                      </span>
                      <span className="num text-right">{formatWords(words)}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
            <section aria-labelledby="by-project-heading" className="card space-y-3">
              <h2 id="by-project-heading" className="text-xl">
                By project
              </h2>
              {stats.data.byProject.length === 0 ? (
                <p className="text-sm text-muted">No words logged in {year}.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {stats.data.byProject.map((p) => (
                    <li
                      key={p.projectId}
                      className="flex items-baseline justify-between gap-3 py-2 text-sm"
                    >
                      <span className="truncate">{p.title}</span>
                      <span className="num">{formatWords(p.words)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
