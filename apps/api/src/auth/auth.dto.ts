import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsTimeZone,
  Length,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const lower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  /** @example "ada@example.com" */
  @Transform(lower)
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(254)
  email: string;

  /** At least 8 characters. @example "correct horse battery" */
  @IsString()
  @MinLength(8, { message: 'password must be at least 8 characters' })
  @MaxLength(200)
  password: string;

  /** @example "Ada" */
  @Transform(trim)
  @IsString()
  @Length(1, 80)
  displayName: string;

  /** IANA time zone; defaults to UTC. @example "Asia/Kuala_Lumpur" */
  @IsOptional()
  @IsTimeZone()
  timezone?: string;
}

export class LoginDto {
  @Transform(lower)
  @IsEmail({}, { message: 'email must be a valid email address' })
  email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  password: string;
}

export class UserDto {
  id: string;
  email: string;
  displayName: string;
  /** @example "Asia/Kuala_Lumpur" */
  timezone: string;
  /** Words per day that keep the streak alive. @example 100 */
  streakMinimum: number;
}

export class UpdateSettingsDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 80)
  displayName?: string;

  @IsOptional()
  @IsTimeZone()
  timezone?: string;

  /** @example 250 */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  streakMinimum?: number;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  currentPassword: string;

  @IsString()
  @MinLength(8, { message: 'newPassword must be at least 8 characters' })
  @MaxLength(200)
  newPassword: string;
}

export class SessionStateDto {
  /** The signed-in writer, or null when signed out. */
  user: UserDto | null;
}
