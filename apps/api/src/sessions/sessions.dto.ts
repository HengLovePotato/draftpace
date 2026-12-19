import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  NotEquals,
  ValidateIf,
} from 'class-validator';
import { IsIsoDate } from '../common/decorators.js';

const trimOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

export class CreateSessionDto {
  /** Defaults to today in the writer's time zone; cannot be in the future. @example "2026-12-19" */
  @IsOptional()
  @IsIsoDate()
  date?: string;

  /** Words added in this session (negative for cuts). Send this or totalWords. @example 850 */
  @IsOptional()
  @IsInt()
  @NotEquals(0)
  @Min(-100_000)
  @Max(100_000)
  words?: number;

  /** The project's new running total; the server works out the difference. @example 24350 */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000_000)
  totalWords?: number;

  /** @example 45 */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(1440)
  minutes?: number | null;

  /** @example "Finally cracked the storm scene" */
  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class UpdateSessionDto {
  @IsOptional()
  @IsIsoDate()
  date?: string;

  @IsOptional()
  @IsInt()
  @NotEquals(0)
  @Min(-100_000)
  @Max(100_000)
  words?: number;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(1440)
  minutes?: number | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class ListSessionsQuery {
  /** @example 50 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;
}

export class SessionDto {
  id: string;
  projectId: string;
  date: string;
  words: number;
  minutes: number | null;
  note: string | null;
  createdAt: Date;
}
