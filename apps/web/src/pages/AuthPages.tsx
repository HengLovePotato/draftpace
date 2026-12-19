import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useLogin, useRegister } from '../api/hooks';
import { ErrorNote } from '../components/Feedback';
import { Logo } from '../components/Logo';

/** Only follow same-site relative paths after sign-in (no open redirects). */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

function Intro({ title }: { title: string }) {
  return (
    <div className="mb-6 text-center">
      <Logo className="justify-center" />
      <h1 className="mt-6 text-3xl">{title}</h1>
      <p className="mt-2 text-sm text-muted">Writing goals that pace themselves.</p>
    </div>
  );
}

export function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    login.mutate(
      { email, password },
      { onSuccess: () => navigate(safeNext(params.get('next')), { replace: true }) },
    );
  }

  return (
    <>
      <Intro title="Welcome back" />
      <form onSubmit={submit} className="card space-y-4">
        <div>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="input"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            className="input"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <ErrorNote error={login.error} />
        <button className="btn-primary w-full" disabled={login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="rounded-xl bg-accent-soft px-3 py-2 text-xs text-accent">
          Demo: <strong>demo@draftpace.app</strong> / <strong>draftpace-demo</strong>
        </p>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        New here?{' '}
        <Link to="/register" className="font-semibold text-accent hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const register = useRegister();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setProblem('Use at least 8 characters for the password.');
    setProblem(null);
    register.mutate(
      { displayName, email, password, timezone },
      { onSuccess: () => navigate('/projects/new', { replace: true }) },
    );
  }

  return (
    <>
      <Intro title="Start pacing your writing" />
      <form onSubmit={submit} className="card space-y-4">
        <div>
          <label className="label" htmlFor="displayName">
            Your name
          </label>
          <input
            id="displayName"
            className="input"
            autoComplete="nickname"
            required
            maxLength={80}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="input"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            className="input"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-describedby="password-hint"
          />
          <p id="password-hint" className="mt-1 text-xs text-muted">
            At least 8 characters.
          </p>
        </div>
        <p className="text-xs text-muted">
          Time zone: <strong>{timezone}</strong> (decides when your day starts; change it in
          Settings).
        </p>
        {problem && (
          <p role="alert" className="text-sm text-behind">
            {problem}
          </p>
        )}
        <ErrorNote error={register.error} />
        <button className="btn-primary w-full" disabled={register.isPending}>
          {register.isPending ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
