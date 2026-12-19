import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { IsIsoDate } from '../common/decorators.js';

export class CreateDayOffDto {
  /** First (or only) day off. @example "2026-12-24" */
  @IsIsoDate()
  date: string;

  /** Optional last day of a range, inclusive (at most 60 days). @example "2026-12-26" */
  @IsOptional()
  @IsIsoDate()
  until?: string;

  /** @example "Christmas with family" */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(120)
  reason?: string | null;
}

export class ListDaysOffQuery {
  @IsOptional()
  @IsIsoDate()
  from?: string;

  @IsOptional()
  @IsIsoDate()
  to?: string;
}

export class DayOffDto {
  id: string;
  date: string;
  reason: string | null;
}
