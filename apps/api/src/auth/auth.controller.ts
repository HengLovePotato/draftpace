import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ApiErrors } from '../common/api-errors.js';
import { CurrentUser, Public } from '../common/decorators.js';
import type { AuthUser } from '../common/types.js';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  SessionStateDto,
  UpdateSettingsDto,
  UserDto,
} from './auth.dto.js';
import { AuthService, toUserDto } from './auth.service.js';
import { clearSessionCookie, setSessionCookie } from './tokens.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** Create an account and sign in (sets the `dp_session` cookie). */
  @Public()
  @UseGuards(ThrottlerGuard)
  @ApiErrors(400, 409, 429)
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserDto> {
    const issued = await this.auth.register(dto);
    setSessionCookie(res, issued.token, issued.expiresAt, this.config.cookieSecure);
    return issued.user;
  }

  /** Sign in with email and password (sets the `dp_session` cookie). */
  @Public()
  @UseGuards(ThrottlerGuard)
  @HttpCode(200)
  @ApiErrors(400, 401, 429)
  @Post('login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response): Promise<UserDto> {
    const issued = await this.auth.login(dto);
    setSessionCookie(res, issued.token, issued.expiresAt, this.config.cookieSecure);
    return issued.user;
  }

  /** Sign out this browser. */
  @ApiCookieAuth()
  @HttpCode(204)
  @ApiErrors(401)
  @Post('logout')
  async logout(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(user.sessionId);
    clearSessionCookie(res, this.config.cookieSecure);
  }

  /** Who is signed in, without an error when nobody is (used by the web app on start-up). */
  @Public()
  @Get('session')
  session(@Req() req: Request): SessionStateDto {
    return { user: req.user ? toUserDto(req.user) : null };
  }

  /** The signed-in writer. */
  @ApiCookieAuth()
  @ApiErrors(401)
  @Get('me')
  me(@CurrentUser() user: AuthUser): UserDto {
    return toUserDto(user);
  }

  /** Update display name, time zone or streak minimum. */
  @ApiCookieAuth()
  @ApiErrors(400, 401)
  @Patch('me')
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateSettingsDto): Promise<UserDto> {
    return this.auth.updateSettings(user.id, dto);
  }

  /** Change the password; every other browser is signed out. */
  @ApiCookieAuth()
  @HttpCode(204)
  @ApiErrors(400, 401)
  @Post('password')
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    await this.auth.changePassword(user, dto);
  }
}
