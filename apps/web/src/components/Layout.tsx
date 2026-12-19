import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router';
import { useLogout, useMe } from '../api/hooks';
import { ErrorNote, Loading } from './Feedback';
import { Logo } from './Logo';

const NAV = [
  { to: '/', label: 'Today', end: true },
  { to: '/projects', label: 'Projects', end: false },
  { to: '/stats', label: 'Stats', end: false },
  { to: '/settings', label: 'Settings', end: false },
];

/** Signed-in shell: header navigation and the page. Redirects to /login when signed out. */
export function AppLayout() {
  const me = useMe();
  const location = useLocation();
  const logout = useLogout();
  // After an explicit sign-out, go to a plain /login (no "next" back to this page).
  const [signingOut, setSigningOut] = useState(false);

  if (me.isPending) return <Loading />;
  if (me.isError) return <ErrorNote error={me.error} />;
  if (!me.data) {
    const next =
      signingOut || location.pathname === '/'
        ? ''
        : `?next=${encodeURIComponent(location.pathname)}`;
    return <Navigate to={`/login${next}`} replace />;
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3">
          <Link to="/" aria-label="Draftpace home">
            <Logo />
          </Link>
          <nav aria-label="Main" className="ml-auto hidden gap-1 sm:flex">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink'}`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <button
            className="ml-auto text-sm text-muted hover:text-ink sm:ml-2"
            onClick={() => {
              setSigningOut(true);
              logout.mutate();
            }}
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pt-6 pb-28 sm:pb-12">
        <Outlet />
      </main>
      <nav
        aria-label="Main (mobile)"
        className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
      >
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              `py-3 text-center text-xs font-semibold ${isActive ? 'text-accent' : 'text-muted'}`
            }
          >
            {n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** Wrapper for the sign-in pages: sends signed-in writers to the app. */
export function PublicLayout() {
  const me = useMe();
  if (me.isPending) return <Loading />;
  if (me.data) return <Navigate to="/" replace />;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <Outlet />
    </main>
  );
}
