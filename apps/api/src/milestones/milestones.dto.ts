import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Max, Min, ValidateIf } from 'class-validator';
import { IsIsoDate } from '../common/decorators.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateMilestoneDto {
  /** @example "End of act one" */
  @Transform(trim)
  @IsString()
  @Length(1, 120)
  title: string;

  /** Running total that marks the milestone; at most the project's target. @example 25000 */
  @IsInt()
  @Min(1)
  @Max(10_000_000)
  targetWords: number;

  /** Optional date to reach it by. @example "2027-01-15" */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsIsoDate()
  dueDate?: string | null;
}

export class UpdateMilestoneDto extends PartialType(CreateMilestoneDto) {}

export class MilestoneDto {
  id: string;
  projectId: string;
  title: string;
  targetWords: number;
  dueDate: string | null;
  /** First date the running total reached targetWords. */
  reachedOn: string | null;
  @ApiProperty({ enum: ['reached', 'upcoming', 'late'] })
  state: 'reached' | 'upcoming' | 'late';
}
