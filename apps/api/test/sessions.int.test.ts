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

describe('writing sessions', () => {
  it('logs words today by default and starts a planned project', async () => {
    const { agent } = await signUp(app);
    const { id } = await createProject(agent);
    const res = await agent
      .post(`/api/projects/${id}/sessions`)
      .send({ words: 750, minutes: 40, note: '  Good flow  ' })
      .expect(201);
    expect(res.body).toMatchObject({
      projectId: id,
      date: today(),
      words: 750,
      minutes: 40,
      note: 'Good flow',
    });
    const project = await agent.get(`/api/projects/${id}`).expect(200);
    expect(project.body.status).toBe('DRAFTING');
    expect(project.body.pace.writtenToday).toBe(750);
    expect(project.body.pace.totalWords).toBe(750);
  });

  it('turns a new running total into the difference', async () => {
    const { agent } = await signUp(app);
    const { id } = await createProject(agent, { startingWords: 2000 });
    await agent
      .post(`/api/projects/${id}/sessions`)
      .send({ words: 500, date: daysFromToday(-1) })
      .expect(201);
    const res = await agent
      .post(`/api/projects/${id}/sessions`)
      .send({ totalWords: 3100 })
      .expect(201);
    expect(res.body.words).toBe(600);
    const cut = await agent
      .post(`/api/projects/${id}/sessions`)
      .send({ totalWords: 2900 })
      .expect(201);
    expect(cut.body.words).toBe(-200);
    await agent.post(`/api/projects/${id}/sessions`).send({ totalWords: 2900 }).expect(400);
  });

  it('needs exactly one of words and totalWords, and no future dates', async () => {
    const { agent } = await signUp(app);
    const { id } = await createProject(agent);
    await agent.post(`/api/projects/${id}/sessions`).send({}).expect(400);
    await agent
      .post(`/api/projects/${id}/sessions`)
      .send({ words: 10, totalWords: 10 })
      .expect(400);
    await agent.post(`/api/projects/${id}/sessions`).send({ words: 0 }).expect(400);
    await agent
      .post(`/api/projects/${id}/sessions`)
      .send({ words: 10, date: daysFromToday(1) })
      .expect(400);
    await agent.post(`/api/projects/${id}/sessions`).send({ words: 10, minutes: 0 }).expect(400);
  });

  it('uses the writer\'s own time zone for "today"', async () => {
    const { agent } = await signUp(app, { timezone: 'Pacific/Kiritimati' }); // UTC+14
    const { id } = await createProject(agent);
    const res = await agent.post(`/api/projects/${id}/sessions`).send({ words: 100 }).expect(201);
    const kiritimati = new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Kiritimati' }).format(
      new Date(),
    );
    expect(res.body.date).toBe(kiritimati);
  });

  it('refuses words on paused, complete and abandoned projects', async () => {
    const { agent } = await signUp(app);
    const { id } = await createProject(agent);
    await agent.post(`/api/projects/${id}/transitions`).send({ action: 'pause' }).expect(200);
    const res = await agent.post(`/api/projects/${id}/sessions`).send({ words: 100 }).expect(409);
    expect(res.body.message).toMatch(/paused/);
    await agent.post(`/api/projects/${id}/transitions`).send({ action: 'abandon' }).expect(200);
    await agent.post(`/api/projects/${id}/sessions`).send({ words: 100 }).expect(409);
  });

  it('recalculates milestones when sessions are edited or deleted', async () => {
    const { agent } = await signUp(app);
    const { id } = await createProject(agent);
    const milestone = await agent
      .post(`/api/projects/${id}/milestones`)
      .send({ title: 'Two thousand', targetWords: 2000 })
      .expect(201);
    expect(milestone.body.reachedOn).toBeNull();

    const a = await agent
      .post(`/api/projects/${id}/sessions`)
      .send({ words: 1500, date: daysFromToday(-3) })
      .expect(201);
    const b = await agent
      .post(`/api/projects/${id}/sessions`)
      .send({ words: 800, date: daysFromToday(-1) })
      .expect(201);
    const reachedOn = async () =>
      (await agent.get(`/api/projects/${id}/milestones`).expect(200)).body[0].reachedOn;
    expect(await reachedOn()).toBe(daysFromToday(-1));

    await agent.patch(`/api/sessions/${a.body.id}`).send({ words: 2100 }).expect(200);
    expect(await reachedOn()).toBe(daysFromToday(-3));

    await agent.delete(`/api/sessions/${a.body.id}`).expect(204);
    expect(await reachedOn()).toBeNull();

    await agent
      .patch(`/api/sessions/${b.body.id}`)
      .send({ date: daysFromToday(2) })
      .expect(400);
  });

  it('lists sessions newest first with a limit', async () => {
    const { agent } = await signUp(app);
    const { id } = await createProject(agent);
    for (const [offset, words] of [
      [-3, 100],
      [-1, 300],
      [-2, 200],
    ] as const) {
      await agent
        .post(`/api/projects/${id}/sessions`)
        .send({ words, date: daysFromToday(offset) })
        .expect(201);
    }
    const res = await agent.get(`/api/projects/${id}/sessions?limit=2`).expect(200);
    expect(res.body.map((s: { words: number }) => s.words)).toEqual([300, 200]);
    await agent.get(`/api/projects/${id}/sessions?limit=0`).expect(400);
  });

  it("hides other writers' sessions", async () => {
    const owner = await signUp(app);
    const other = await signUp(app);
    const { id } = await createProject(owner.agent);
    const s = await owner.agent
      .post(`/api/projects/${id}/sessions`)
      .send({ words: 100 })
      .expect(201);
    await other.agent.patch(`/api/sessions/${s.body.id}`).send({ words: 5 }).expect(404);
    await other.agent.delete(`/api/sessions/${s.body.id}`).expect(404);
    await other.agent.get(`/api/projects/${id}/sessions`).expect(404);
  });
});
