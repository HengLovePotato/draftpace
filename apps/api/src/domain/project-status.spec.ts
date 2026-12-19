import { describe, expect, it } from 'vitest';
import {
  InvalidTransitionError,
  applyTransition,
  availableActions,
  canLogWords,
  statusAfterLogging,
  type LifecycleState,
} from './project-status.js';

const state = (
  status: LifecycleState['status'],
  extra: Partial<LifecycleState> = {},
): LifecycleState => ({
  status,
  resumeStatus: null,
  completedAt: null,
  ...extra,
});

describe('project lifecycle', () => {
  it('lists the actions each status allows', () => {
    expect(availableActions('PLANNING')).toEqual(['start', 'pause', 'abandon']);
    expect(availableActions('DRAFTING')).toEqual(['revise', 'complete', 'pause', 'abandon']);
    expect(availableActions('REVISING')).toEqual(['redraft', 'complete', 'pause', 'abandon']);
    expect(availableActions('PAUSED')).toEqual(['resume', 'abandon']);
    expect(availableActions('COMPLETE')).toEqual(['reopen']);
    expect(availableActions('ABANDONED')).toEqual(['revive']);
  });

  it('walks the happy path from planning to complete', () => {
    const now = new Date('2026-12-19T10:00:00Z');
    let s = applyTransition(state('PLANNING'), 'start');
    expect(s.status).toBe('DRAFTING');
    s = applyTransition(s, 'revise');
    expect(s.status).toBe('REVISING');
    s = applyTransition(s, 'complete', now);
    expect(s).toEqual({ status: 'COMPLETE', resumeStatus: null, completedAt: now });
  });

  it('remembers where a paused project resumes', () => {
    const paused = applyTransition(state('REVISING'), 'pause');
    expect(paused).toMatchObject({ status: 'PAUSED', resumeStatus: 'REVISING' });
    expect(applyTransition(paused, 'resume')).toMatchObject({
      status: 'REVISING',
      resumeStatus: null,
    });
  });

  it('resumes into drafting when the previous status is unknown', () => {
    expect(applyTransition(state('PAUSED'), 'resume').status).toBe('DRAFTING');
  });

  it('clears completedAt when a finished project is reopened', () => {
    const done = state('COMPLETE', { completedAt: new Date() });
    expect(applyTransition(done, 'reopen')).toEqual({
      status: 'REVISING',
      resumeStatus: null,
      completedAt: null,
    });
  });

  it('revives an abandoned project as planning', () => {
    expect(applyTransition(state('ABANDONED'), 'revive').status).toBe('PLANNING');
  });

  it('rejects transitions the status does not allow', () => {
    expect(() => applyTransition(state('PLANNING'), 'complete')).toThrow(InvalidTransitionError);
    expect(() => applyTransition(state('COMPLETE'), 'pause')).toThrow(
      'Cannot pause a project that is complete.',
    );
  });

  it('only accepts words while the project is active', () => {
    expect(canLogWords('PLANNING')).toBe(true);
    expect(canLogWords('DRAFTING')).toBe(true);
    expect(canLogWords('REVISING')).toBe(true);
    expect(canLogWords('PAUSED')).toBe(false);
    expect(canLogWords('COMPLETE')).toBe(false);
    expect(canLogWords('ABANDONED')).toBe(false);
  });

  it('starts the draft when the first words are logged', () => {
    expect(statusAfterLogging('PLANNING')).toBe('DRAFTING');
    expect(statusAfterLogging('REVISING')).toBe('REVISING');
  });
});
