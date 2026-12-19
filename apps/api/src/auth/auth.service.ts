import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, MoreThan, Not, type Repository } from 'typeorm';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { AuthSession, User } from '../database/entities.js';
import type { AuthUser } from '../common/types.js';
import type {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  UpdateSettingsDto,
  UserDto,
} from './auth.dto.js';
import { getDummyHash, hashPassword, verifyPassword } from './password.js';
import { generateToken, hashToken } from './tokens.js';

export interface IssuedSession {
  user: UserDto;
  token: string;
  expiresAt: Date;
}

export function toUserDto(
  user: Pick<User, 'id' | 'email' | 'displayName' | 'timezone' | 'streakMinimum'>,
): UserDto {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    timezone: user.timezone,
    streakMinimum: user.streakMinimum,
  };
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(AuthSession) private readonly sessions: Repository<AuthSession>,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async register(dto: RegisterDto): Promise<IssuedSession> {
    if (await this.users.existsBy({ email: dto.email })) {
      throw new ConflictException('An account with this email already exists.');
    }
    const user = await this.users.save(
      this.users.create({
        email: dto.email,
        displayName: dto.displayName,
        passwordHash: await hashPassword(dto.password),
        timezone: dto.timezone ?? 'UTC',
      }),
    );
    return this.issueSession(user);
  }

  async login(dto: LoginDto): Promise<IssuedSession> {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email: dto.email })
      .getOne();
    const ok = user
      ? await verifyPassword(user.passwordHash, dto.password)
      : await verifyPassword(await getDummyHash(), dto.password).then(() => false);
    if (!user || !ok) throw new UnauthorizedException('Email or password is incorrect.');
    return this.issueSession(user);
  }

  async logout(sessionId: string): Promise<void> {
    await this.sessions.delete({ id: sessionId });
  }

  /** Resolves a cookie token to the signed-in writer, or null when unknown/expired. */
  async userForToken(token: string): Promise<AuthUser | null> {
    if (!token || token.length > 100) return null;
    const session = await this.sessions.findOne({
      where: { tokenHash: hashToken(token), expiresAt: MoreThan(new Date()) },
      relations: { user: true },
    });
    if (!session) return null;
    return { ...toUserDto(session.user), sessionId: session.id };
  }

  async updateSettings(userId: string, dto: UpdateSettingsDto): Promise<UserDto> {
    const user = await this.users.findOneByOrFail({ id: userId });
    if (dto.displayName !== undefined) user.displayName = dto.displayName;
    if (dto.timezone !== undefined) user.timezone = dto.timezone;
    if (dto.streakMinimum !== undefined) user.streakMinimum = dto.streakMinimum;
    return toUserDto(await this.users.save(user));
  }

  /** Changes the password and signs out every other browser. */
  async changePassword(auth: AuthUser, dto: ChangePasswordDto): Promise<void> {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.id = :id', { id: auth.id })
      .getOneOrFail();
    if (!(await verifyPassword(user.passwordHash, dto.currentPassword))) {
      throw new UnauthorizedException('Current password is incorrect.');
    }
    await this.users.update({ id: user.id }, { passwordHash: await hashPassword(dto.newPassword) });
    await this.sessions.delete({ userId: user.id, id: Not(auth.sessionId) });
  }

  private async issueSession(user: User): Promise<IssuedSession> {
    const token = generateToken();
    const expiresAt = new Date(Date.now() + this.config.sessionTtlDays * 86_400_000);
    await this.sessions.insert({ userId: user.id, tokenHash: hashToken(token), expiresAt });
    // Housekeeping: drop this writer's expired sessions.
    await this.sessions.delete({ userId: user.id, expiresAt: LessThan(new Date()) });
    return { user: toUserDto(user), token, expiresAt };
  }
}
