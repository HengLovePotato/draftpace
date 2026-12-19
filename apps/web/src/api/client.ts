/** Thin fetch wrapper: JSON in/out, same-origin cookies, readable errors. */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ErrorBody {
  message?: string | string[];
}

function capitalise(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: options.method ?? 'GET',
    credentials: 'same-origin',
    headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data: unknown = text ? JSON.parse(text) : undefined;
  if (!res.ok) {
    const raw = (data as ErrorBody | undefined)?.message;
    const details = (Array.isArray(raw) ? raw : raw ? [raw] : []).map(capitalise);
    const message =
      details[0] ??
      (res.status === 429
        ? 'Too many attempts. Wait a minute and try again.'
        : 'Something went wrong.');
    throw new ApiError(res.status, message, details);
  }
  return data as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError)
    return error.details.length > 1 ? error.details.join(' · ') : error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong.';
}
