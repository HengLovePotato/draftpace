import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createProject, createTestApp, daysFromToday, resetDb, signUp, today } from './helpers.js';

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

describe('days off', () => {
  it('adds a range idempotently, lists and deletes', async () => {
    const { agent } = await signUp(app);
    const first = await agent
      .post('/api/days-off')
      .send({ date: daysFromToday(5), until: daysFromToday(7), reason: 'Retreat' })
      .expect(201);
    expect(first.body).toHaveLength(3);
    const again = await agent
      .post('/api/days-off')
      .send({ date: daysFromToday(6), until: daysFromToday(8) })
      .expect(201);
    expect(again.body.map((d: { reason: string | null }) => d.reason)).toEqual([
      'Retreat',
      'Retreat',
      null,
    ]);

    const list = await agent.get(`/api/days-off?from=${daysFromToday(6)}`).expect(200);
    expect(list.body).toHaveLength(3);
    await agent.delete(`/api/days-off/${list.body[0].id}`).expect(204);
    expect((await agent.get('/api/days-off').expect(200)).body).toHaveLength(3);
  });

  it('rejects backwards and oversized ranges', async () => {
    const { agent } = await signUp(app);
    await agent
      .post('/api/days-off')
      .send({ date: daysFromToday(5), until: daysFromToday(1) })
      .expect(400);
    await agent
      .post('/api/days-off')
      .send({ date: daysFromToday(0), until: daysFromToday(60) })
      .expect(400);
    await agent.post('/api/days-off').send({ date: 'tomorrow' }).expect(400);
  });

  it('removes a day off from the writing days of every project', async () => {
    const { agent } = await signUp(app);
    const { id } = await createProject(agent, { startDate: today(), deadline: daysFromToday(9) });
    await agent
      .post('/api/days-off')
      .send({ date: daysFromToday(3), until: daysFromToday(4) })
      .expect(201);
    const project = await agent.get(`/api/projects/${id}`).expect(200);
    expect(project.body.pace.totalWritingDays).toBe(8);
    expect(project.body.pace.dailyTarget).toBe(1250);
  });

  it("cannot delete another writer's day off", async () => {
    const a = await signUp(app);
    const b = await signUp(app);
    const [day] = (
      await a.agent
        .post('/api/days-off')
        .send({ date: daysFromToday(1) })
        .expect(201)
    ).body;
    await b.agent.delete(`/api/days-off/${day.id}`).expect(404);
  });
});

describe('dashboard', () => {
  it('sums today across active projects and tracks the streak', async () => {
    const { agent } = await signUp(app);
    await agent.patch('/api/auth/me').send({ streakMinimum: 300 }).expect(200);
    const novel = await createProject(agent, { startDate: today(), deadline: daysFromToday(9) });
    const story = await createProject(agent, {
      title: 'Story',
      targetWords: 2000,
      startDate: today(),
      deadline: daysFromToday(1),
    });
    const paused = await createProject(agent, { title: 'Paused' });
    await agent
      .post(`/api/projects/${paused.id}/transitions`)
      .send({ action: 'pause' })
      .expect(200);

    for (const offset of [-3, -2, -1]) {
      await agent
        .post(`/api/projects/${novel.id}/sessions`)
        .send({ words: 400, date: daysFromToday(offset) })
        .expect(201);
    }
    await agent.post(`/api/projects/${story.id}/sessions`).send({ words: 250 }).expect(201);

    const res = await agent.get('/api/dashboard').expect(200);
    expect(res.body.today).toBe(today());
    expect(res.body.activeProjects.map((p: { title: string }) => p.title)).toEqual([
      'Story',
      'Test Novel',
    ]);
    // Novel: 10,000 − 1,200 left over 10 days → 880. Story: 2,000 over 2 days → 1,000.
    expect(res.body.todayTarget).toBe(1880);
    expect(res.body.wordsToday).toBe(250);
    expect(res.body.todayRemaining).toBe(1630);
    expect(res.body.streak).toMatchObject({
      current: 3,
      longest: 3,
      todayMet: false,
      atRisk: true,
    });
    expect(res.body.lastSevenDays).toHaveLength(7);
    expect(res.body.lastSevenDays.at(-1)).toEqual({ date: today(), words: 250, isDayOff: false });

    await agent.post(`/api/projects/${story.id}/sessions`).send({ words: 100 }).expect(201);
    const after = await agent.get('/api/dashboard').expect(200);
    expect(after.body.streak).toMatchObject({ current: 4, todayMet: true, atRisk: false });
  });
});

describe('words written vs net words', () => {
  it('does not let a revision cut break the streak or the heatmap', async () => {
    const { agent } = await signUp(app);
    const { id } = await createProject(agent, { startingWords: 5000 });
    await agent
      .post(`/api/projects/${id}/sessions`)
      .send({ words: 300, date: daysFromToday(-1) })
      .expect(201);
    await agent.post(`/api/projects/${id}/sessions`).send({ words: 400 }).expect(201);
    await agent.post(`/api/projects/${id}/sessions`).send({ words: -900 }).expect(201);

    const dash = await agent.get('/api/dashboard').expect(200);
    expect(dash.body.wordsToday).toBe(400);
    expect(dash.body.streak).toMatchObject({ current: 2, todayMet: true });
    // The project total is still net of the cut.
    expect(dash.body.activeProjects[0].pace.totalWords).toBe(4800);
    expect(dash.body.activeProjects[0].pace.writtenToday).toBe(-500);

    const stats = await agent.get(`/api/stats?year=${today().slice(0, 4)}`).expect(200);
    expect(stats.body.bestDay).toEqual({ date: today(), words: 400 });
  });
});

describe('stats', () => {
  it('aggregates a year of writing', async () => {
    const { agent } = await signUp(app);
    const a = await createProject(agent, { title: 'A', startDate: daysFromToday(-30) });
    const b = await createProject(agent, { title: 'B', startDate: daysFromToday(-30) });
    await agent
      .post(`/api/projects/${a.id}/sessions`)
      .send({ words: 900, date: today() })
      .expect(201);
    await agent
      .post(`/api/projects/${b.id}/sessions`)
      .send({ words: 300, date: today() })
      .expect(201);
    await agent
      .post(`/api/projects/${b.id}/sessions`)
      .send({ words: 500, date: daysFromToday(-1) })
      .expect(201);

    const year = Number(today().slice(0, 4));
    const res = await agent.get(`/api/stats?year=${year}`).expect(200);
    const inYear = daysFromToday(-1).startsWith(String(year));
    expect(res.body.year).toBe(year);
    expect(res.body.bestDay).toEqual({ date: today(), words: 1200 });
    expect(res.body.byProject[0]).toMatchObject({ title: 'A', words: 900 });
    expect(res.body.totalWords).toBe(inYear ? 1700 : 1200);
    expect(res.body.daysWritten).toBe(inYear ? 2 : 1);
    expect(res.body.byMonth.reduce((s: number, n: number) => s + n, 0)).toBe(res.body.totalWords);

    const empty = await agent.get(`/api/stats?year=${year - 5}`).expect(200);
    expect(empty.body).toMatchObject({ totalWords: 0, daysWritten: 0, bestDay: null, days: [] });
    await agent.get('/api/stats?year=1999').expect(400);
  });
});
