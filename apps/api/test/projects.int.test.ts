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

describe('projects', () => {
  it('creates a project with defaults and a live pace', async () => {
    const { agent } = await signUp(app);
    const res = await agent
      .post('/api/projects')
      .send({ title: '  My Novel ', targetWords: 50_000, deadline: daysFromToday(49) })
      .expect(201);
    expect(res.body).toMatchObject({
      title: 'My Novel',
      kind: 'NOVEL',
      status: 'PLANNING',
      startDate: today(),
      writingDays: 127,
      startingWords: 0,
      availableActions: ['start', 'pause', 'abandon'],
      today: today(),
      milestones: [],
    });
    expect(res.body.pace).toMatchObject({
      totalWritingDays: 50,
      dailyTarget: 1000,
      todayTarget: 1000,
      status: 'on_track',
    });
    expect(res.body.chart).toHaveLength(50);
  });

  it('validates fields and cross-field rules', async () => {
    const { agent } = await signUp(app);
    await agent
      .post('/api/projects')
      .send({
        title: 'X',
        targetWords: 1000,
        startDate: daysFromToday(5),
        deadline: daysFromToday(1),
      })
      .expect(400)
      .expect((r) => expect(r.body.message).toBe('deadline must be on or after startDate.'));
    await agent
      .post('/api/projects')
      .send({ title: 'X', targetWords: 1000, startingWords: 1000, deadline: daysFromToday(1) })
      .expect(400);
    const bad = await agent
      .post('/api/projects')
      .send({ title: 'X', targetWords: 1.5, deadline: '2026-02-30', writingDays: 0, kind: 'EPIC' })
      .expect(400);
    expect(bad.body.message).toEqual(
      expect.arrayContaining([
        'targetWords must be an integer number',
        'deadline must be a date in YYYY-MM-DD format',
      ]),
    );
  });

  it('lists projects nearest deadline first, with an active filter', async () => {
    const { agent } = await signUp(app);
    const later = await createProject(agent, { title: 'Later', deadline: daysFromToday(30) });
    const sooner = await createProject(agent, { title: 'Sooner', deadline: daysFromToday(5) });
    await agent.post(`/api/projects/${later.id}/transitions`).send({ action: 'pause' }).expect(200);

    const all = await agent.get('/api/projects').expect(200);
    expect(all.body.map((p: { title: string }) => p.title)).toEqual(['Sooner', 'Later']);
    const active = await agent.get('/api/projects?status=active').expect(200);
    expect(active.body.map((p: { id: string }) => p.id)).toEqual([sooner.id]);
    const paused = await agent.get('/api/projects?status=PAUSED').expect(200);
    expect(paused.body).toHaveLength(1);
    expect(paused.body[0].pace.status).toBe('paused');
    await agent.get('/api/projects?status=nonsense').expect(400);
  });

  it('keeps writers apart: another writer gets 404', async () => {
    const owner = await signUp(app);
    const intruder = await signUp(app);
    const project = await createProject(owner.agent);
    await intruder.agent.get(`/api/projects/${project.id}`).expect(404);
    await intruder.agent.patch(`/api/projects/${project.id}`).send({ title: 'Mine' }).expect(404);
    await intruder.agent
      .post(`/api/projects/${project.id}/transitions`)
      .send({ action: 'start' })
      .expect(404);
    await intruder.agent.delete(`/api/projects/${project.id}`).expect(404);
    await intruder.agent
      .post(`/api/projects/${project.id}/sessions`)
      .send({ words: 10 })
      .expect(404);
    expect((await intruder.agent.get('/api/projects').expect(200)).body).toEqual([]);
    await owner.agent.get(`/api/projects/${project.id}`).expect(200);
  });

  it('rejects malformed ids with 400', async () => {
    const { agent } = await signUp(app);
    await agent.get('/api/projects/not-a-uuid').expect(400);
  });

  it('updates a project and recalculates the pace', async () => {
    const { agent } = await signUp(app);
    const project = await createProject(agent, { startDate: today(), deadline: daysFromToday(9) });
    const res = await agent
      .patch(`/api/projects/${project.id}`)
      .send({ targetWords: 20_000, writingDays: 127, notes: '  Second act notes ' })
      .expect(200);
    expect(res.body.targetWords).toBe(20_000);
    expect(res.body.notes).toBe('Second act notes');
    expect(res.body.pace.dailyTarget).toBe(2000);
    await agent
      .patch(`/api/projects/${project.id}`)
      .send({ deadline: daysFromToday(-30) })
      .expect(400);
  });

  it('refuses to lower the target below an existing milestone', async () => {
    const { agent } = await signUp(app);
    const project = await createProject(agent);
    await agent
      .post(`/api/projects/${project.id}/milestones`)
      .send({ title: 'Big', targetWords: 9000 })
      .expect(201);
    await agent.patch(`/api/projects/${project.id}`).send({ targetWords: 8000 }).expect(400);
  });

  it('moves through the lifecycle and rejects illegal transitions', async () => {
    const { agent } = await signUp(app);
    const { id } = await createProject(agent);
    const step = (action: string, code = 200) =>
      agent.post(`/api/projects/${id}/transitions`).send({ action }).expect(code);

    expect((await step('start')).body.status).toBe('DRAFTING');
    expect((await step('revise')).body.status).toBe('REVISING');
    expect((await step('pause')).body.status).toBe('PAUSED');
    expect((await step('resume')).body.status).toBe('REVISING');
    const done = await step('complete');
    expect(done.body.status).toBe('COMPLETE');
    expect(done.body.completedAt).not.toBeNull();
    expect(done.body.availableActions).toEqual(['reopen']);
    const conflict = await step('pause', 409);
    expect(conflict.body.message).toBe('Cannot pause a project that is complete.');
    expect((await step('reopen')).body).toMatchObject({ status: 'REVISING', completedAt: null });
    await agent.post(`/api/projects/${id}/transitions`).send({ action: 'explode' }).expect(400);
  });

  it('deletes a project with its sessions and milestones', async () => {
    const { agent } = await signUp(app);
    const { id } = await createProject(agent);
    await agent.post(`/api/projects/${id}/sessions`).send({ words: 500 }).expect(201);
    await agent
      .post(`/api/projects/${id}/milestones`)
      .send({ title: 'M', targetWords: 400 })
      .expect(201);
    await agent.delete(`/api/projects/${id}`).expect(204);
    await agent.get(`/api/projects/${id}`).expect(404);
    await agent.get(`/api/projects/${id}/sessions`).expect(404);
  });
});

describe('milestones', () => {
  it('computes reach dates and late state, and enforces uniqueness and bounds', async () => {
    const { agent } = await signUp(app);
    const { id } = await createProject(agent);
    await agent
      .post(`/api/projects/${id}/sessions`)
      .send({ words: 1200, date: daysFromToday(-2) })
      .expect(201);

    const reached = await agent
      .post(`/api/projects/${id}/milestones`)
      .send({ title: 'First thousand', targetWords: 1000 })
      .expect(201);
    expect(reached.body).toMatchObject({ reachedOn: daysFromToday(-2), state: 'reached' });

    const late = await agent
      .post(`/api/projects/${id}/milestones`)
      .send({ title: 'Overdue', targetWords: 5000, dueDate: daysFromToday(-1) })
      .expect(201);
    expect(late.body).toMatchObject({ reachedOn: null, state: 'late' });

    await agent
      .post(`/api/projects/${id}/milestones`)
      .send({ title: 'Dup', targetWords: 1000 })
      .expect(409);
    await agent
      .post(`/api/projects/${id}/milestones`)
      .send({ title: 'Too big', targetWords: 20_000 })
      .expect(400);

    const updated = await agent
      .patch(`/api/milestones/${late.body.id}`)
      .send({ targetWords: 1100, dueDate: null })
      .expect(200);
    expect(updated.body).toMatchObject({
      targetWords: 1100,
      reachedOn: daysFromToday(-2),
      state: 'reached',
    });

    const list = await agent.get(`/api/projects/${id}/milestones`).expect(200);
    expect(list.body.map((m: { targetWords: number }) => m.targetWords)).toEqual([1000, 1100]);

    await agent.delete(`/api/milestones/${late.body.id}`).expect(204);
    await agent.delete(`/api/milestones/${late.body.id}`).expect(404);
  });
});
