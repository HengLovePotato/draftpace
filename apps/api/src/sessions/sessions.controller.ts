import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { ApiErrors } from '../common/api-errors.js';
import { CurrentUser } from '../common/decorators.js';
import type { AuthUser } from '../common/types.js';
import {
  CreateSessionDto,
  ListSessionsQuery,
  SessionDto,
  UpdateSessionDto,
} from './sessions.dto.js';
import { SessionsService } from './sessions.service.js';

@ApiTags('sessions')
@ApiCookieAuth()
@ApiErrors(400, 401, 404)
@Controller()
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  /** Writing sessions of a project, newest first. */
  @Get('projects/:projectId/sessions')
  list(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query() query: ListSessionsQuery,
  ): Promise<SessionDto[]> {
    return this.sessions.list(user, projectId, query.limit);
  }

  /** Log words: send `words` (added) or `totalWords` (new running total). Logging on a PLANNING project starts the draft; PAUSED, COMPLETE and ABANDONED projects answer 409. */
  @ApiErrors(409)
  @Post('projects/:projectId/sessions')
  create(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateSessionDto,
  ): Promise<SessionDto> {
    return this.sessions.create(user, projectId, dto);
  }

  /** Correct a session; milestone reach dates are recalculated. */
  @Patch('sessions/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSessionDto,
  ): Promise<SessionDto> {
    return this.sessions.update(user, id, dto);
  }

  @HttpCode(204)
  @Delete('sessions/:id')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.sessions.remove(user, id);
  }
}
