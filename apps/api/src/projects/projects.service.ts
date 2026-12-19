import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { type DataSource, MoreThan, type Repository } from 'typeorm';
import type { AuthUser } from '../common/types.js';
import { Milestone, Project } from '../database/entities.js';
import { ALL_DAYS, todayIn } from '../domain/dates.js';
import { burnUp, computePace } from '../domain/pace.js';
import {
  applyTransition,
  InvalidTransitionError,
  isActive,
  type ProjectAction,
} from '../domain/project-status.js';
import { MilestonesService, toMilestoneDto } from '../milestones/milestones.service.js';
import { ProgressService } from './progress.service.js';
import type {
  CreateProjectDto,
  ListProjectsQuery,
  ProjectDetailDto,
  ProjectSummaryDto,
  UpdateProjectDto,
} from './projects.dto.js';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project) private readonly projects: Repository<Project>,
    @InjectDataSource() private readonly db: DataSource,
    private readonly progress: ProgressService,
    private readonly milestones: MilestonesService,
  ) {}

  async list(user: AuthUser, query: ListProjectsQuery): Promise<ProjectSummaryDto[]> {
    const status = query.status ?? 'all';
    let projects = await this.projects.find({
      where: { userId: user.id, ...(status !== 'all' && status !== 'active' ? { status } : {}) },
      order: { deadline: 'ASC', createdAt: 'ASC' },
    });
    if (status === 'active') projects = projects.filter((p) => isActive(p.status));
    return this.progress.summarizeMany(user.id, projects, todayIn(user.timezone));
  }

  async get(user: AuthUser, id: string): Promise<ProjectDetailDto> {
    const project = await this.owned(user.id, id);
    const today = todayIn(user.timezone);
    const [daysOff, totals, milestones] = await Promise.all([
      this.progress.daysOffFor(user.id),
      this.progress.dailyTotalsByProject([project.id]),
      this.db.manager.find(Milestone, { where: { projectId: id }, order: { targetWords: 'ASC' } }),
    ]);
    const input = this.progress.paceInput(project, totals.get(project.id) ?? [], daysOff, today);
    return {
      ...this.progress.summarize(project, computePace(input)),
      chart: burnUp(input),
      milestones: milestones.map((m) => toMilestoneDto(m, today)),
      today,
    };
  }

  async create(user: AuthUser, dto: CreateProjectDto): Promise<ProjectDetailDto> {
    const project = this.projects.create({
      userId: user.id,
      title: dto.title,
      kind: dto.kind ?? 'NOVEL',
      targetWords: dto.targetWords,
      startingWords: dto.startingWords ?? 0,
      startDate: dto.startDate ?? todayIn(user.timezone),
      deadline: dto.deadline,
      writingDays: dto.writingDays ?? ALL_DAYS,
      notes: dto.notes?.trim() || null,
    });
    this.validate(project);
    const saved = await this.projects.save(project);
    return this.get(user, saved.id);
  }

  async update(user: AuthUser, id: string, dto: UpdateProjectDto): Promise<ProjectDetailDto> {
    await this.db.transaction(async (em) => {
      const project = await em.findOne(Project, {
        where: { id, userId: user.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!project) throw new NotFoundException('Project not found.');
      const before = { startDate: project.startDate, startingWords: project.startingWords };
      Object.assign(project, {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.kind !== undefined && { kind: dto.kind }),
        ...(dto.targetWords !== undefined && { targetWords: dto.targetWords }),
        ...(dto.startingWords !== undefined && { startingWords: dto.startingWords }),
        ...(dto.startDate !== undefined && { startDate: dto.startDate }),
        ...(dto.deadline !== undefined && { deadline: dto.deadline }),
        ...(dto.writingDays !== undefined && { writingDays: dto.writingDays }),
        ...(dto.notes !== undefined && { notes: dto.notes?.trim() || null }),
      });
      this.validate(project);
      if (
        dto.targetWords !== undefined &&
        (await em.existsBy(Milestone, { projectId: id, targetWords: MoreThan(dto.targetWords) }))
      ) {
        throw new BadRequestException(
          'Some milestones are above the new target. Lower or delete them first.',
        );
      }
      await em.save(project);
      if (
        before.startDate !== project.startDate ||
        before.startingWords !== project.startingWords
      ) {
        await this.milestones.recompute(em, project);
      }
    });
    return this.get(user, id);
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    const project = await this.owned(user.id, id);
    await this.projects.delete({ id: project.id });
  }

  async transition(user: AuthUser, id: string, action: ProjectAction): Promise<ProjectDetailDto> {
    const project = await this.owned(user.id, id);
    try {
      const next = applyTransition(project, action);
      await this.projects.update({ id }, next);
    } catch (error) {
      if (error instanceof InvalidTransitionError) throw new ConflictException(error.message);
      throw error;
    }
    return this.get(user, id);
  }

  private async owned(userId: string, id: string): Promise<Project> {
    const project = await this.projects.findOneBy({ id, userId });
    if (!project) throw new NotFoundException('Project not found.');
    return project;
  }

  private validate(p: Project) {
    if (p.deadline < p.startDate) {
      throw new BadRequestException('deadline must be on or after startDate.');
    }
    if (p.startingWords >= p.targetWords) {
      throw new BadRequestException('startingWords must be less than targetWords.');
    }
  }
}
