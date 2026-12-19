import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useCreateProject, useMe, useProject, useProjects, useUpdateProject } from '../api/hooks';
import { PaceBadge, StatusBadge } from '../components/Badges';
import { EmptyState, ErrorNote, Loading } from '../components/Feedback';
import { ProgressBar } from '../components/ProgressBar';
import { ProjectForm } from '../components/ProjectForm';
import { KIND_LABELS, describeWritingDays, formatDate, formatWords, todayIn } from '../lib/format';

const FILTERS = [
  { value: 'active', label: 'Active' },
  { value: 'all', label: 'All' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'COMPLETE', label: 'Complete' },
  { value: 'ABANDONED', label: 'Abandoned' },
];

export function ProjectsPage() {
  const [params, setParams] = useSearchParams();
  const status = FILTERS.some((f) => f.value === params.get('status'))
    ? params.get('status')!
    : 'active';
  const projects = useProjects(status);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl">Projects</h1>
        <Link to="/projects/new" className="btn-primary">
          New project
        </Link>
      </div>
      <div role="tablist" aria-label="Filter projects" className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            role="tab"
            aria-selected={status === f.value}
            onClick={() => setParams(f.value === 'active' ? {} : { status: f.value })}
            className={`rounded-full border px-3 py-1 text-sm ${
              status === f.value
                ? 'border-accent bg-accent text-white'
                : 'border-line bg-card text-muted hover:text-ink'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {projects.isPending ? (
        <Loading />
      ) : projects.isError ? (
        <ErrorNote error={projects.error} />
      ) : projects.data.length === 0 ? (
        <EmptyState title="No projects here">
          {status === 'active'
            ? 'Start one and set a deadline — the pace is worked out for you.'
            : 'Try another filter.'}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {projects.data.map((p) => (
            <li key={p.id}>
              <Link
                to={`/projects/${p.id}`}
                className="card block transition-shadow hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-xl">{p.title}</h2>
                    <p className="mt-0.5 text-xs text-muted">
                      {KIND_LABELS[p.kind]} · {describeWritingDays(p.writingDays)} · due{' '}
                      {formatDate(p.deadline, true)}
                    </p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-4 flex items-baseline justify-between text-sm">
                  <span className="num text-lg">
                    {formatWords(p.pace.totalWords)}
                    <span className="text-sm text-muted"> / {formatWords(p.targetWords)}</span>
                  </span>
                  <PaceBadge status={p.pace.status} />
                </div>
                <div className="mt-2">
                  <ProgressBar
                    value={p.pace.totalWords}
                    max={p.targetWords}
                    tone={
                      p.pace.status === 'behind' || p.pace.status === 'overdue'
                        ? 'behind'
                        : 'accent'
                    }
                    label={`${p.title} progress`}
                    size="sm"
                  />
                </div>
                {['PLANNING', 'DRAFTING', 'REVISING'].includes(p.status) &&
                  p.pace.remainingWords > 0 && (
                    <p className="mt-3 text-xs text-muted">
                      {formatWords(p.pace.dailyTarget)} words per writing day ·{' '}
                      {p.pace.writingDaysLeft} writing days left
                    </p>
                  )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function NewProjectPage() {
  const me = useMe();
  const navigate = useNavigate();
  const create = useCreateProject();
  const today = todayIn(me.data?.timezone ?? 'UTC');
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-3xl">New project</h1>
      <div className="card">
        <ProjectForm
          today={today}
          submitLabel="Create project"
          pending={create.isPending}
          error={create.error}
          onSubmit={(input) =>
            create.mutate(input, { onSuccess: (p) => navigate(`/projects/${p.id}`) })
          }
          onCancel={() => navigate(-1)}
        />
      </div>
    </div>
  );
}

export function EditProjectPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const project = useProject(id);
  const update = useUpdateProject(id);
  if (project.isPending) return <Loading />;
  if (project.isError) return <ErrorNote error={project.error} />;
  const p = project.data;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-3xl">Edit “{p.title}”</h1>
      <div className="card">
        <ProjectForm
          initial={p}
          today={p.today}
          submitLabel="Save changes"
          pending={update.isPending}
          error={update.error}
          onSubmit={(input) =>
            update.mutate(input, { onSuccess: () => navigate(`/projects/${id}`) })
          }
          onCancel={() => navigate(`/projects/${id}`)}
        />
      </div>
    </div>
  );
}
