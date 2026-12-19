import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { safeNext } from '../lib/navigation';
import { routes } from '../routes';
import { demoUser, mockApi, pace, project, renderRoutes } from '../test/utils';

afterEach(() => vi.unstubAllGlobals());

const dashboard = {
  today: '2026-12-19',
  isDayOff: false,
  streakMinimum: 200,
  streak: { current: 9, longest: 16, todayMet: false, atRisk: true, lastMetOn: '2026-12-18' },
  wordsToday: 300,
  todayTarget: 800,
  todayRemaining: 500,
  wordsThisWeek: 5030,
  lastSevenDays: [{ date: '2026-12-19', words: 300, isDayOff: false }],
  activeProjects: [
    project(),
    project({
      id: 'p2',
      title: 'Field Notes',
      status: 'PLANNING',
      pace: pace({ status: 'not_started', todayTarget: 0, dailyTarget: 385 }),
      startDate: '2026-12-22',
    }),
  ],
};

describe('safeNext', () => {
  it('only allows same-site paths', () => {
    expect(safeNext('/projects/1')).toBe('/projects/1');
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext('https://evil.example')).toBe('/');
    expect(safeNext(null)).toBe('/');
  });
});

describe('routing and auth', () => {
  it('sends signed-out visitors to the login page and back after signing in', async () => {
    let signedIn = false;
    const { calls } = mockApi({
      'GET /auth/session': () => ({ body: { user: signedIn ? demoUser : null } }),
      'POST /auth/login': () => {
        signedIn = true;
        return { body: demoUser };
      },
      'GET /projects': [],
    });
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/projects');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?next=%2Fprojects');

    await user.type(screen.getByLabelText('Email'), 'demo@draftpace.app');
    await user.type(screen.getByLabelText('Password'), 'draftpace-demo');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/projects');
    expect(calls.find((c) => c.path === '/auth/login')?.body).toEqual({
      email: 'demo@draftpace.app',
      password: 'draftpace-demo',
    });
  });

  it('shows a sign-in error from the API', async () => {
    mockApi({
      'GET /auth/session': { user: null },
      'POST /auth/login': { status: 401, body: { message: 'Email or password is incorrect.' } },
    });
    const user = userEvent.setup();
    renderRoutes(routes, '/login');
    await user.type(await screen.findByLabelText('Email'), 'x@example.com');
    await user.type(screen.getByLabelText('Password'), 'nope');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
  });
});

describe('DashboardPage', () => {
  it('shows today, the streak warning and a card per active project', async () => {
    mockApi({ 'GET /auth/session': { user: demoUser }, 'GET /dashboard': dashboard });
    renderRoutes(routes, '/');
    expect(await screen.findByRole('heading', { name: /, Maya\./ })).toBeInTheDocument();
    expect(screen.getByText('Saturday, December 19')).toBeInTheDocument();
    expect(screen.getByText('Write 200 words today to keep it going.')).toBeInTheDocument();
    const salt = screen.getByRole('article', { name: 'The Salt Road' });
    expect(within(salt).getByText('500 to go')).toBeInTheDocument();
    expect(within(salt).getByText('Ahead')).toBeInTheDocument();
    const notes = screen.getByRole('article', { name: 'Field Notes' });
    expect(within(notes).getByText(/Starts in 3 days at 385 words/)).toBeInTheDocument();
  });

  it('invites a new writer to start a project', async () => {
    mockApi({
      'GET /auth/session': { user: demoUser },
      'GET /dashboard': {
        ...dashboard,
        activeProjects: [],
        streak: { ...dashboard.streak, current: 0, atRisk: false },
      },
    });
    renderRoutes(routes, '/');
    expect(await screen.findByText('Nothing on the desk yet')).toBeInTheDocument();
  });
});

describe('ProjectsPage', () => {
  it('filters projects by status', async () => {
    const { calls } = mockApi({
      'GET /auth/session': { user: demoUser },
      'GET /projects': () => ({ body: [project()] }),
    });
    const user = userEvent.setup();
    renderRoutes(routes, '/projects');
    expect(await screen.findByText('The Salt Road')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Complete' }));
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Complete' })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    );
    const urls = calls.filter((c) => c.path === '/projects');
    expect(urls.length).toBeGreaterThanOrEqual(2);
    const fetchMock = vi.mocked(fetch);
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('status=COMPLETE'))).toBe(true);
  });
});
