import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api } from './client';
import type {
  Dashboard,
  DayOff,
  Milestone,
  ProjectAction,
  ProjectDetail,
  ProjectInput,
  ProjectSummary,
  Session,
  Stats,
  User,
} from './types';

export const keys = {
  me: ['me'] as const,
  dashboard: ['dashboard'] as const,
  projects: (status: string) => ['projects', status] as const,
  project: (id: string) => ['project', id] as const,
  sessions: (id: string) => ['sessions', id] as const,
  stats: (year: number) => ['stats', year] as const,
  daysOff: ['days-off'] as const,
};

/** Anything that changes words or projects can move every number on screen. */
function invalidateWriting(qc: QueryClient, projectId?: string) {
  void qc.invalidateQueries({ queryKey: keys.dashboard });
  void qc.invalidateQueries({ queryKey: ['projects'] });
  void qc.invalidateQueries({ queryKey: ['stats'] });
  if (projectId) {
    void qc.invalidateQueries({ queryKey: keys.project(projectId) });
    void qc.invalidateQueries({ queryKey: keys.sessions(projectId) });
  }
}

// ── Auth ──────────────────────────────────────────────────────────────────────────────────

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: async () => (await api<{ user: User | null }>('/auth/session')).user,
    staleTime: 5 * 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) =>
      api<User>('/auth/login', { method: 'POST', body }),
    onSuccess: (user) => {
      qc.clear();
      qc.setQueryData(keys.me, user);
    },
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      email: string;
      password: string;
      displayName: string;
      timezone: string;
    }) => api<User>('/auth/register', { method: 'POST', body }),
    onSuccess: (user) => {
      qc.clear();
      qc.setQueryData(keys.me, user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSettled: () => {
      qc.clear();
      qc.setQueryData(keys.me, null);
    },
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<Pick<User, 'displayName' | 'timezone' | 'streakMinimum'>>) =>
      api<User>('/auth/me', { method: 'PATCH', body }),
    onSuccess: (user) => {
      qc.setQueryData(keys.me, user);
      invalidateWriting(qc);
      void qc.invalidateQueries({ queryKey: ['project'] });
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (body: { currentPassword: string; newPassword: string }) =>
      api<void>('/auth/password', { method: 'POST', body }),
  });
}

// ── Reading ───────────────────────────────────────────────────────────────────────────────

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: () => api<Dashboard>('/dashboard') });
}

export function useProjects(status: string) {
  return useQuery({
    queryKey: keys.projects(status),
    queryFn: () => api<ProjectSummary[]>(`/projects?status=${encodeURIComponent(status)}`),
  });
}

export function useProject(id: string) {
  return useQuery({
    queryKey: keys.project(id),
    queryFn: () => api<ProjectDetail>(`/projects/${id}`),
  });
}

export function useSessions(projectId: string) {
  return useQuery({
    queryKey: keys.sessions(projectId),
    queryFn: () => api<Session[]>(`/projects/${projectId}/sessions?limit=200`),
  });
}

export function useStats(year: number) {
  return useQuery({ queryKey: keys.stats(year), queryFn: () => api<Stats>(`/stats?year=${year}`) });
}

export function useDaysOff() {
  return useQuery({ queryKey: keys.daysOff, queryFn: () => api<DayOff[]>('/days-off') });
}

// ── Writing ───────────────────────────────────────────────────────────────────────────────

export interface LogInput {
  date?: string;
  words?: number;
  totalWords?: number;
  minutes?: number | null;
  note?: string | null;
}

export function useLogSession(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: LogInput) =>
      api<Session>(`/projects/${projectId}/sessions`, { method: 'POST', body }),
    onSuccess: () => invalidateWriting(qc, projectId),
  });
}

export function useUpdateSession(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string;
      date?: string;
      words?: number;
      note?: string | null;
    }) => api<Session>(`/sessions/${id}`, { method: 'PATCH', body }),
    onSuccess: () => invalidateWriting(qc, projectId),
  });
}

export function useDeleteSession(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/sessions/${id}`, { method: 'DELETE' }),
    onSuccess: () => invalidateWriting(qc, projectId),
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ProjectInput) => api<ProjectDetail>('/projects', { method: 'POST', body }),
    onSuccess: () => invalidateWriting(qc),
  });
}

export function useUpdateProject(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<ProjectInput>) =>
      api<ProjectDetail>(`/projects/${id}`, { method: 'PATCH', body }),
    onSuccess: (project) => {
      qc.setQueryData(keys.project(id), project);
      invalidateWriting(qc, id);
    },
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/projects/${id}`, { method: 'DELETE' }),
    // The deleted project's own queries are left to expire: removing them while the page that
    // shows them is still mounted (navigation runs in a transition) would refetch them and 404.
    onSuccess: () => invalidateWriting(qc),
  });
}

export function useTransition(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (action: ProjectAction) =>
      api<ProjectDetail>(`/projects/${id}/transitions`, { method: 'POST', body: { action } }),
    onSuccess: (project) => {
      qc.setQueryData(keys.project(id), project);
      invalidateWriting(qc, id);
    },
  });
}

export function useCreateMilestone(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { title: string; targetWords: number; dueDate?: string | null }) =>
      api<Milestone>(`/projects/${projectId}/milestones`, { method: 'POST', body }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: keys.project(projectId) }),
  });
}

export function useDeleteMilestone(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/milestones/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: keys.project(projectId) }),
  });
}

export function useAddDayOff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { date: string; until?: string; reason?: string | null }) =>
      api<DayOff[]>('/days-off', { method: 'POST', body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.daysOff });
      invalidateWriting(qc);
      void qc.invalidateQueries({ queryKey: ['project'] });
    },
  });
}

export function useDeleteDayOff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/days-off/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.daysOff });
      invalidateWriting(qc);
      void qc.invalidateQueries({ queryKey: ['project'] });
    },
  });
}
