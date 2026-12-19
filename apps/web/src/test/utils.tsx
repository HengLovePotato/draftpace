import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { vi } from 'vitest';
import type { Pace, ProjectSummary, User } from '../api/types';

type Handler = (init: { method: string; body: unknown }) => { status?: number; body?: unknown };

/** Replaces fetch with a tiny router: keys are "METHOD /path" (query string ignored). */
export function mockApi(routes: Record<string, Handler | unknown>) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const method = init?.method ?? 'GET';
    const path = url.pathname.replace(/^\/api/, '');
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    const route = routes[`${method} ${path}`];
    if (route === undefined)
      return new Response(JSON.stringify({ message: 'Not mocked' }), { status: 404 });
    // A plain value is the 200 body; { status, body } sets the status too; a function decides.
    const isResult = (v: unknown): v is { status: number; body?: unknown } =>
      typeof v === 'object' && v !== null && typeof (v as { status?: unknown }).status === 'number';
    const result =
      typeof route === 'function'
        ? (route as Handler)({ method, body })
        : isResult(route)
          ? route
          : { body: route };
    const status = result.status ?? 200;
    return new Response(status === 204 ? null : JSON.stringify(result.body ?? {}), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return { calls, fetchMock };
}

export function renderRoutes(routes: RouteObject[], initialPath: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] });
  return {
    router,
    client,
    ...render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  };
}

export function renderWithProviders(ui: ReactElement, path = '/') {
  return renderRoutes([{ path: '*', element: ui }], path);
}

export const demoUser: User = {
  id: 'u1',
  email: 'demo@draftpace.app',
  displayName: 'Maya',
  timezone: 'UTC',
  streakMinimum: 200,
};

export function pace(overrides: Partial<Pace> = {}): Pace {
  return {
    totalWords: 42_000,
    remainingWords: 48_000,
    percentComplete: 46,
    writtenToday: 300,
    totalWritingDays: 100,
    writingDaysLeft: 60,
    isWritingDayToday: true,
    plannedDailyWords: 780,
    dailyTarget: 800,
    todayTarget: 800,
    todayRemaining: 500,
    plannedByYesterday: 40_000,
    wordsAheadOfPlan: 2000,
    averageDailyWords: 900,
    projectedFinish: '2027-02-16',
    status: 'ahead',
    ...overrides,
  };
}

export function project(overrides: Partial<ProjectSummary> = {}): ProjectSummary {
  return {
    id: 'p1',
    title: 'The Salt Road',
    kind: 'NOVEL',
    status: 'DRAFTING',
    targetWords: 90_000,
    startingWords: 12_000,
    startDate: '2026-11-04',
    deadline: '2027-03-04',
    writingDays: 63,
    notes: null,
    completedAt: null,
    createdAt: '2026-11-04T00:00:00Z',
    availableActions: ['revise', 'complete', 'pause', 'abandon'],
    pace: pace(),
    ...overrides,
  };
}
