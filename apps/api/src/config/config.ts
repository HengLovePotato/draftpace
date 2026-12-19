/** Typed, validated application configuration read once from environment variables. */
export interface AppConfig {
  port: number;
  databaseUrl: string;
  corsOrigins: string[];
  cookieSecure: boolean;
  sessionTtlDays: number;
  authRateLimit: number;
}

export const APP_CONFIG = Symbol('APP_CONFIG');

function int(name: string, value: string | undefined, fallback: number, min: number, max: number) {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max} (got "${value}")`);
  }
  return n;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  return {
    port: int('PORT', env.PORT, 3000, 1, 65535),
    databaseUrl,
    corsOrigins: (env.CORS_ORIGINS ?? '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    cookieSecure: env.COOKIE_SECURE === 'true',
    sessionTtlDays: int('SESSION_TTL_DAYS', env.SESSION_TTL_DAYS, 30, 1, 365),
    authRateLimit: int('AUTH_RATE_LIMIT', env.AUTH_RATE_LIMIT, 10, 1, 10000),
  };
}
