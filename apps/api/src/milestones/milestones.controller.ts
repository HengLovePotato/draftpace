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
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { ApiErrors } from '../common/api-errors.js';
import { CurrentUser } from '../common/decorators.js';
import type { AuthUser } from '../common/types.js';
import { CreateMilestoneDto, MilestoneDto, UpdateMilestoneDto } from './milestones.dto.js';
import { MilestonesService } from './milestones.service.js';

@ApiTags('milestones')
@ApiCookieAuth()
@ApiErrors(400, 401, 404)
@Controller()
export class MilestonesController {
  constructor(private readonly milestones: MilestonesService) {}

  /** Milestones of a project, smallest word count first. */
  @Get('projects/:projectId/milestones')
  list(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ): Promise<MilestoneDto[]> {
    return this.milestones.list(user, projectId);
  }

  /** Add a word-count milestone; its reach date is worked out immediately. */
  @ApiErrors(409)
  @Post('projects/:projectId/milestones')
  create(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateMilestoneDto,
  ): Promise<MilestoneDto> {
    return this.milestones.create(user, projectId, dto);
  }

  @Patch('milestones/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMilestoneDto,
  ): Promise<MilestoneDto> {
    return this.milestones.update(user, id, dto);
  }

  @HttpCode(204)
  @Delete('milestones/:id')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.milestones.remove(user, id);
  }
}
