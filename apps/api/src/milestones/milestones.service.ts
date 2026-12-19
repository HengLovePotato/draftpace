import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { type DataSource, type EntityManager } from 'typeorm';
import { Milestone, Project, WritingSession } from '../database/entities.js';
import { todayIn, type IsoDate } from '../domain/dates.js';
import { milestoneReachDates } from '../domain/milestones.js';
import type { AuthUser } from '../common/types.js';
import type { CreateMilestoneDto, MilestoneDto, UpdateMilestoneDto } from './milestones.dto.js';

export function toMilestoneDto(m: Milestone, today: IsoDate): MilestoneDto {
  return {
    id: m.id,
    projectId: m.projectId,
    title: m.title,
    targetWords: m.targetWords,
    dueDate: m.dueDate,
    reachedOn: m.reachedOn,
    state: m.reachedOn ? 'reached' : m.dueDate && m.dueDate < today ? 'late' : 'upcoming',
  };
}

@Injectable()
export class MilestonesService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** Recomputes reachedOn for every milestone of a project (inside the caller's transaction). */
  async recompute(em: EntityManager, project: Project): Promise<void> {
    const milestones = await em.findBy(Milestone, { projectId: project.id });
    if (milestones.length === 0) return;
    const sessions = await em.find(WritingSession, {
      where: { projectId: project.id },
      select: { date: true, words: true, createdAt: true },
    });
    const reached = milestoneReachDates(
      project.startDate,
      project.startingWords,
      sessions,
      milestones.map((m) => m.targetWords),
    );
    for (const m of milestones) {
      const reachedOn = reached.get(m.targetWords) ?? null;
      if (m.reachedOn !== reachedOn) await em.update(Milestone, { id: m.id }, { reachedOn });
    }
  }

  async list(user: AuthUser, projectId: string): Promise<MilestoneDto[]> {
    await this.ownedProject(this.db.manager, user.id, projectId);
    const milestones = await this.db.manager.find(Milestone, {
      where: { projectId },
      order: { targetWords: 'ASC' },
    });
    const today = todayIn(user.timezone);
    return milestones.map((m) => toMilestoneDto(m, today));
  }

  create(user: AuthUser, projectId: string, dto: CreateMilestoneDto): Promise<MilestoneDto> {
    return this.db.transaction(async (em) => {
      const project = await this.ownedProject(em, user.id, projectId, true);
      this.checkTarget(project, dto.targetWords);
      await this.checkUnique(em, projectId, dto.targetWords);
      const milestone = await em.save(
        em.create(Milestone, {
          projectId,
          title: dto.title,
          targetWords: dto.targetWords,
          dueDate: dto.dueDate ?? null,
        }),
      );
      await this.recompute(em, project);
      return toMilestoneDto(
        await em.findOneByOrFail(Milestone, { id: milestone.id }),
        todayIn(user.timezone),
      );
    });
  }

  update(user: AuthUser, milestoneId: string, dto: UpdateMilestoneDto): Promise<MilestoneDto> {
    return this.db.transaction(async (em) => {
      const milestone = await this.ownedMilestone(em, user.id, milestoneId);
      const project = await this.ownedProject(em, user.id, milestone.projectId, true);
      if (dto.targetWords !== undefined && dto.targetWords !== milestone.targetWords) {
        this.checkTarget(project, dto.targetWords);
        await this.checkUnique(em, project.id, dto.targetWords);
        milestone.targetWords = dto.targetWords;
      }
      if (dto.title !== undefined) milestone.title = dto.title;
      if (dto.dueDate !== undefined) milestone.dueDate = dto.dueDate;
      await em.save(milestone);
      await this.recompute(em, project);
      return toMilestoneDto(
        await em.findOneByOrFail(Milestone, { id: milestone.id }),
        todayIn(user.timezone),
      );
    });
  }

  async remove(user: AuthUser, milestoneId: string): Promise<void> {
    const milestone = await this.ownedMilestone(this.db.manager, user.id, milestoneId);
    await this.db.manager.delete(Milestone, { id: milestone.id });
  }

  private checkTarget(project: Project, targetWords: number) {
    if (targetWords > project.targetWords) {
      throw new BadRequestException(
        `targetWords must not exceed the project target (${project.targetWords}).`,
      );
    }
  }

  private async checkUnique(em: EntityManager, projectId: string, targetWords: number) {
    if (await em.existsBy(Milestone, { projectId, targetWords })) {
      throw new ConflictException('This project already has a milestone at that word count.');
    }
  }

  private async ownedProject(em: EntityManager, userId: string, projectId: string, lock = false) {
    const project = await em.findOne(Project, {
      where: { id: projectId, userId },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!project) throw new NotFoundException('Project not found.');
    return project;
  }

  private async ownedMilestone(em: EntityManager, userId: string, milestoneId: string) {
    const milestone = await em
      .createQueryBuilder(Milestone, 'm')
      .innerJoin('m.project', 'p')
      .where('m.id = :milestoneId AND p.userId = :userId', { milestoneId, userId })
      .getOne();
    if (!milestone) throw new NotFoundException('Milestone not found.');
    return milestone;
  }
}
