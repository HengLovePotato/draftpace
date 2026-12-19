import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, type Repository } from 'typeorm';
import { DayOff, Project, WritingSession } from '../database/entities.js';
import type { IsoDate } from '../domain/dates.js';
import { computePace, type Pace, type PaceInput, type SessionLike } from '../domain/pace.js';
import { availableActions } from '../domain/project-status.js';
import type { ProjectSummaryDto } from './projects.dto.js';

/**
 * Loads what the pure pace/streak functions need (daily word totals and days off) with a
 * couple of aggregate queries, and maps projects to API views.
 */
@Injectable()
export class ProgressService {
  constructor(
    @InjectRepository(WritingSession) private readonly sessions: Repository<WritingSession>,
    @InjectRepository(DayOff) private readonly daysOff: Repository<DayOff>,
  ) {}

  async daysOffFor(userId: string): Promise<Set<IsoDate>> {
    const rows = await this.daysOff.find({ where: { userId }, select: { date: true } });
    return new Set(rows.map((r) => r.date));
  }

  /** Daily totals per project: Map<projectId, [{date, words}]>. */
  async dailyTotalsByProject(projectIds: string[]): Promise<Map<string, SessionLike[]>> {
    const result = new Map<string, SessionLike[]>(projectIds.map((id) => [id, []]));
    if (projectIds.length === 0) return result;
    const rows = await this.sessions
      .createQueryBuilder('s')
      .select('s.projectId', 'projectId')
      .addSelect('s.date', 'date')
      .addSelect('SUM(s.words)::int', 'words')
      .where({ projectId: In(projectIds) })
      .groupBy('s.projectId')
      .addGroupBy('s.date')
      .orderBy('s.date')
      .getRawMany<{ projectId: string; date: string; words: number }>();
    for (const r of rows) result.get(r.projectId)?.push({ date: r.date, words: Number(r.words) });
    return result;
  }

  /**
   * Words *written* per date across all of a writer's projects: the sum of positive sessions.
   * Cuts made while revising lower a project's total but never cost a streak day.
   */
  async dailyTotalsForUser(
    userId: string,
    from?: IsoDate,
    to?: IsoDate,
  ): Promise<Map<IsoDate, number>> {
    const qb = this.sessions
      .createQueryBuilder('s')
      .innerJoin('s.project', 'p')
      .select('s.date', 'date')
      .addSelect('SUM(GREATEST(s.words, 0))::int', 'words')
      .where('p.userId = :userId', { userId })
      .groupBy('s.date')
      .orderBy('s.date');
    if (from) qb.andWhere('s.date >= :from', { from });
    if (to) qb.andWhere('s.date <= :to', { to });
    const rows = await qb.getRawMany<{ date: string; words: number }>();
    return new Map(rows.map((r) => [r.date, Number(r.words)]));
  }

  paceInput(
    project: Project,
    sessions: readonly SessionLike[],
    daysOff: ReadonlySet<IsoDate>,
    today: IsoDate,
  ): PaceInput {
    return {
      targetWords: project.targetWords,
      startingWords: project.startingWords,
      startDate: project.startDate,
      deadline: project.deadline,
      writingDays: project.writingDays,
      status: project.status,
      daysOff,
      sessions,
      today,
    };
  }

  summarize(project: Project, pace: Pace): ProjectSummaryDto {
    return {
      id: project.id,
      title: project.title,
      kind: project.kind,
      status: project.status,
      targetWords: project.targetWords,
      startingWords: project.startingWords,
      startDate: project.startDate,
      deadline: project.deadline,
      writingDays: project.writingDays,
      notes: project.notes,
      completedAt: project.completedAt,
      createdAt: project.createdAt,
      availableActions: availableActions(project.status),
      pace,
    };
  }

  /** Summaries (with pace) for many projects at once. */
  async summarizeMany(
    userId: string,
    projects: Project[],
    today: IsoDate,
  ): Promise<ProjectSummaryDto[]> {
    const [daysOff, totals] = await Promise.all([
      this.daysOffFor(userId),
      this.dailyTotalsByProject(projects.map((p) => p.id)),
    ]);
    return projects.map((p) =>
      this.summarize(p, computePace(this.paceInput(p, totals.get(p.id) ?? [], daysOff, today))),
    );
  }
}
