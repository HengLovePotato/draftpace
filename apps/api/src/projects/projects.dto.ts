import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsIsoDate } from '../common/decorators.js';
import { PROJECT_KINDS, type ProjectKind } from '../database/entities.js';
import {
  PROJECT_ACTIONS,
  PROJECT_STATUSES,
  type ProjectAction,
  type ProjectStatus,
} from '../domain/project-status.js';
import type { PaceStatus } from '../domain/pace.js';
import { MilestoneDto } from '../milestones/milestones.dto.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateProjectDto {
  /** @example "The Lighthouse Keeper's Daughter" */
  @Transform(trim)
  @IsString()
  @Length(1, 120)
  title: string;

  @ApiProperty({ enum: PROJECT_KINDS, default: 'NOVEL' })
  @IsOptional()
  @IsIn(PROJECT_KINDS)
  kind?: ProjectKind;

  /** Total words the finished draft should have. @example 80000 */
  @IsInt()
  @Min(1)
  @Max(10_000_000)
  targetWords: number;

  /** Words already written before tracking started. @example 0 */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000_000)
  startingWords?: number;

  /** Defaults to today in the writer's time zone. @example "2026-12-01" */
  @IsOptional()
  @IsIsoDate()
  startDate?: string;

  /** @example "2027-03-31" */
  @IsIsoDate()
  deadline: string;

  /** Weekday bit mask: Mon=1, Tue=2, Wed=4, Thu=8, Fri=16, Sat=32, Sun=64. Defaults to every day. @example 31 */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(127)
  writingDays?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class UpdateProjectDto extends PartialType(CreateProjectDto) {}

export class TransitionDto {
  @ApiProperty({ enum: PROJECT_ACTIONS })
  @IsIn(PROJECT_ACTIONS)
  action: ProjectAction;
}

export class ListProjectsQuery {
  @ApiProperty({ required: false, enum: ['active', 'all', ...PROJECT_STATUSES], default: 'all' })
  @IsOptional()
  @IsIn(['active', 'all', ...PROJECT_STATUSES])
  status?: 'active' | 'all' | ProjectStatus;
}

export class PaceDto {
  totalWords: number;
  remainingWords: number;
  percentComplete: number;
  writtenToday: number;
  totalWritingDays: number;
  writingDaysLeft: number;
  isWritingDayToday: boolean;
  plannedDailyWords: number;
  /** Words needed per remaining writing day, fixed at the start of today. */
  dailyTarget: number;
  /** dailyTarget on a writing day, otherwise 0. */
  todayTarget: number;
  todayRemaining: number;
  plannedByYesterday: number;
  /** Positive when ahead of the plan line, negative when behind. */
  wordsAheadOfPlan: number;
  /** Average words per writing day over the last 14 days. */
  averageDailyWords: number | null;
  projectedFinish: string | null;
  @ApiProperty({
    enum: ['done', 'ahead', 'on_track', 'behind', 'overdue', 'not_started', 'paused', 'closed'],
  })
  status: PaceStatus;
}

export class ProjectSummaryDto {
  id: string;
  title: string;
  @ApiProperty({ enum: PROJECT_KINDS })
  kind: ProjectKind;
  @ApiProperty({ enum: PROJECT_STATUSES })
  status: ProjectStatus;
  targetWords: number;
  startingWords: number;
  startDate: string;
  deadline: string;
  writingDays: number;
  notes: string | null;
  completedAt: Date | null;
  createdAt: Date;
  @ApiProperty({ enum: PROJECT_ACTIONS, isArray: true })
  availableActions: ProjectAction[];
  pace: PaceDto;
}

export class ChartPointDto {
  date: string;
  planned: number;
  actual: number | null;
}

export class ProjectDetailDto extends ProjectSummaryDto {
  /** Burn-up chart: plan line to the deadline, actual line to today. */
  chart: ChartPointDto[];
  milestones: MilestoneDto[];
  /** Today's date in the writer's time zone. */
  today: string;
}
