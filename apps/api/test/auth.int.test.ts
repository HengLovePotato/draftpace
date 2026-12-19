import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDb, signUp } from './helpers.js';

let app: INestApplication;

beforeAll(async () => {
  app = await createTestApp();
});
afterAll(async () => {
  await app.close();
});
beforeEach(async () => {
  await resetDb(app);
});

describe('auth', () => {
  it('registers, sets an httpOnly session cookie and returns the writer', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: '  Ada@Example.COM ',
        password: 'longenough',
        displayName: ' Ada ',
        timezone: 'Asia/Kuala_Lumpur',
      })
      .expect(201);
    expect(res.body).toMatchObject({
      email: 'ada@example.com',
      displayName: 'Ada',
      timezone: 'Asia/Kuala_Lumpur',
      streakMinimum: 100,
    });
    expect(res.body).not.toHaveProperty('passwordHash');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/dp_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  it('rejects a duplicate email with 409', async () => {
    await signUp(app, { email: 'dup@example.com' });
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'DUP@example.com', password: 'longenough', displayName: 'Dup' })
      .expect(409);
    expect(res.body.message).toBe('An account with this email already exists.');
  });

  it('validates the registration body', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: 'short', displayName: '', isAdmin: true })
      .expect(400);
    expect(res.body.message).toEqual(
      expect.arrayContaining([
        'property isAdmin should not exist',
        'email must be a valid email address',
        'password must be at least 8 characters',
      ]),
    );
  });

  it('rejects an unknown time zone', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'tz@example.com',
        password: 'longenough',
        displayName: 'Tz',
        timezone: 'Mars/Base',
      })
      .expect(400);
  });

  it('signs in with the right password only', async () => {
    const { email } = await signUp(app);
    const server = app.getHttpServer();
    await request(server)
      .post('/api/auth/login')
      .send({ email, password: 'wrong password' })
      .expect(401);
    await request(server)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'whatever123' })
      .expect(401);
    const ok = await request(server)
      .post('/api/auth/login')
      .send({ email: email.toUpperCase(), password: 'correct horse battery' })
      .expect(200);
    expect(ok.body.email).toBe(email);
  });

  it('requires a session for protected routes', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/auth/me').expect(401);
    await request(server).get('/api/projects').set('Cookie', 'dp_session=forged').expect(401);
    await request(server).get('/api/health').expect(200);
  });

  it('reports the session state without an error when signed out', async () => {
    await request(app.getHttpServer()).get('/api/auth/session').expect(200, { user: null });
    const { agent, email } = await signUp(app);
    const res = await agent.get('/api/auth/session').expect(200);
    expect(res.body.user.email).toBe(email);
  });

  it('signs out and invalidates the session', async () => {
    const { agent } = await signUp(app);
    await agent.get('/api/auth/me').expect(200);
    const res = await agent.post('/api/auth/logout').expect(204);
    expect(String(res.headers['set-cookie'])).toMatch(/dp_session=;/);
    await agent.get('/api/auth/me').expect(401);
  });

  it('updates settings', async () => {
    const { agent } = await signUp(app);
    const res = await agent
      .patch('/api/auth/me')
      .send({ displayName: 'Renamed', timezone: 'Europe/Lisbon', streakMinimum: 250 })
      .expect(200);
    expect(res.body).toMatchObject({
      displayName: 'Renamed',
      timezone: 'Europe/Lisbon',
      streakMinimum: 250,
    });
    await agent.patch('/api/auth/me').send({ streakMinimum: 0 }).expect(400);
  });

  it('changes the password and signs out other browsers', async () => {
    const { agent, email } = await signUp(app);
    const other = request.agent(app.getHttpServer());
    await other
      .post('/api/auth/login')
      .send({ email, password: 'correct horse battery' })
      .expect(200);

    await agent
      .post('/api/auth/password')
      .send({ currentPassword: 'nope', newPassword: 'brand new secret' })
      .expect(401);
    await agent
      .post('/api/auth/password')
      .send({ currentPassword: 'correct horse battery', newPassword: 'brand new secret' })
      .expect(204);

    await agent.get('/api/auth/me').expect(200);
    await other.get('/api/auth/me').expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'brand new secret' })
      .expect(200);
  });
});

describe('auth rate limit', () => {
  let limited: INestApplication;
  beforeAll(async () => {
    limited = await createTestApp({ authRateLimit: 3 });
  });
  afterAll(async () => {
    await limited.close();
  });

  it('answers 429 after too many sign-in attempts', async () => {
    const server = limited.getHttpServer();
    const attempt = () =>
      request(server)
        .post('/api/auth/login')
        .send({ email: 'x@example.com', password: 'whatever123' });
    for (let i = 0; i < 3; i++) expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(429);
  });
});
