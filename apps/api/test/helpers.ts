import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { AppConfig } from '../src/config/config.js';
import { todayIn, addDays } from '../src/domain/dates.js';
import { TEST_DATABASE_URL } from './global-setup.js';

export type Agent = ReturnType<typeof request.agent>;

export async function createTestApp(overrides: Partial<AppConfig> = {}) {
  const config: AppConfig = {
    port: 0,
    databaseUrl: TEST_DATABASE_URL,
    corsOrigins: [],
    cookieSecure: false,
    sessionTtlDays: 30,
    authRateLimit: 10_000,
    ...overrides,
  };
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.register(config)],
  }).compile();
  const app: INestApplication = configureApp(
    moduleRef.createNestApplication({ logger: false }),
    config,
  );
  await app.init();
  return app;
}

/** Wipes every table (users cascade to everything else). */
export async function resetDb(app: INestApplication) {
  await app.get(DataSource).query('TRUNCATE users CASCADE');
}

let counter = 0;

/** Registers a fresh writer and returns a cookie-carrying agent. */
export async function signUp(
  app: INestApplication,
  overrides: { email?: string; timezone?: string; displayName?: string } = {},
): Promise<{ agent: Agent; email: string; id: string }> {
  const agent = request.agent(app.getHttpServer());
  const email = overrides.email ?? `writer${++counter}-${Date.now()}@example.com`;
  const res = await agent
    .post('/api/auth/register')
    .send({
      email,
      password: 'correct horse battery',
      displayName: overrides.displayName ?? 'Test Writer',
      timezone: overrides.timezone ?? 'UTC',
    })
    .expect(201);
  return { agent, email, id: res.body.id as string };
}

export const today = () => todayIn('UTC');
export const daysFromToday = (n: number) => addDays(today(), n);

export async function createProject(agent: Agent, body: Record<string, unknown> = {}) {
  const res = await agent
    .post('/api/projects')
    .send({
      title: 'Test Novel',
      targetWords: 10_000,
      startDate: daysFromToday(-9),
      deadline: daysFromToday(10),
      ...body,
    })
    .expect(201);
  return res.body as { id: string; status: string; [key: string]: unknown };
}
