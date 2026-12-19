import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource, EntityManager } from 'typeorm';
import type { AuthUser } from '../common/types.js';
import { Project, WritingSession } from '../database/entities.js';
import { todayIn } from '../domain/dates.js';
import { canLogWords, statusAfterLogging } from '../domain/project-status.js';
import { MilestonesService } from '../milestones/milestones.service.js';
import type { CreateSessionDto, SessionDto, UpdateSessionDto } from './sessions.dto.js';

export function toSessionDto(s: WritingSession): SessionDto {
  return {
    id: s.id,
    projectId: s.projectId,
    date: s.date,
    words: s.words,
    minutes: s.minutes,
    note: s.note,
    createdAt: s.createdAt,
  };
}

@Injectable()
export class SessionsService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly milestones: MilestonesService,
  ) {}

  async list(user: AuthUser, projectId: string, limit = 100): Promise<SessionDto[]> {
    await this.lockProject(this.db.manager, user.id, projectId, false);
    const sessions = await this.db.manager.find(WritingSession, {
      where: { projectId },
      order: { date: 'DESC', createdAt: 'DESC' },
      take: limit,
    });
    return sessions.map(toSessionDto);
  }

  /**
   * Logs words. Runs in one transaction with the project row locked, so concurrent logs
   * cannot interleave the "totalWords" difference or the milestone recalculation.
   */
  create(user: AuthUser, projectId: string, dto: CreateSessionDto): Promise<SessionDto> {
    if ((dto.words === undefined) === (dto.totalWords === undefined)) {
      throw new BadRequestException('Send either words or totalWords (exactly one).');
    }
    const today = todayIn(user.timezone);
    const date = dto.date ?? today;
    if (date > today) throw new BadRequestException('date cannot be in the future.');

    return this.db.transaction(async (em) => {
      const project = await this.lockProject(em, user.id, projectId, true);
      if (!canLogWords(project.status)) {
        throw new ConflictException(
          `This project is ${project.status.toLowerCase()}; resume or reopen it to log words.`,
        );
      }
      let words = dto.words;
      if (dto.totalWords !== undefined) {
        const current = await this.currentTotal(em, project);
        words = dto.totalWords - current;
        if (words === 0)
          throw new BadRequestException('totalWords is the same as the current total.');
        if (Math.abs(words) > 100_000) {
          throw new BadRequestException(
            'A single session can change the total by at most 100,000 words.',
          );
        }
      }
      const session = await em.save(
        em.create(WritingSession, {
          projectId,
          date,
          words: words!,
          minutes: dto.minutes ?? null,
          note: dto.note ?? null,
        }),
      );
      const nextStatus = statusAfterLogging(project.status);
      if (nextStatus !== project.status) {
        await em.update(Project, { id: project.id }, { status: nextStatus });
      }
      await this.milestones.recompute(em, project);
      return toSessionDto(session);
    });
  }

  update(user: AuthUser, sessionId: string, dto: UpdateSessionDto): Promise<SessionDto> {
    if (dto.date !== undefined && dto.date > todayIn(user.timezone)) {
      throw new BadRequestException('date cannot be in the future.');
    }
    return this.db.transaction(async (em) => {
      const session = await this.owned(em, user.id, sessionId);
      const project = await this.lockProject(em, user.id, session.projectId, true);
      if (dto.date !== undefined) session.date = dto.date;
      if (dto.words !== undefined) session.words = dto.words;
      if (dto.minutes !== undefined) session.minutes = dto.minutes;
      if (dto.note !== undefined) session.note = dto.note;
      await em.save(session);
      await this.milestones.recompute(em, project);
      return toSessionDto(session);
    });
  }

  remove(user: AuthUser, sessionId: string): Promise<void> {
    return this.db.transaction(async (em) => {
      const session = await this.owned(em, user.id, sessionId);
      const project = await this.lockProject(em, user.id, session.projectId, true);
      await em.delete(WritingSession, { id: session.id });
      await this.milestones.recompute(em, project);
    });
  }

  private async currentTotal(em: EntityManager, project: Project): Promise<number> {
    const row = await em
      .createQueryBuilder(WritingSession, 's')
      .select('COALESCE(SUM(s.words), 0)::int', 'sum')
      .where('s.projectId = :id', { id: project.id })
      .getRawOne<{ sum: number }>();
    return project.startingWords + Number(row?.sum ?? 0);
  }

  private async lockProject(em: EntityManager, userId: string, projectId: string, lock: boolean) {
    const project = await em.findOne(Project, {
      where: { id: projectId, userId },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!project) throw new NotFoundException('Project not found.');
    return project;
  }

  private async owned(em: EntityManager, userId: string, sessionId: string) {
    const session = await em
      .createQueryBuilder(WritingSession, 's')
      .innerJoin('s.project', 'p')
      .where('s.id = :sessionId AND p.userId = :userId', { sessionId, userId })
      .getOne();
    if (!session) throw new NotFoundException('Session not found.');
    return session;
  }
}
