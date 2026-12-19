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
  CreateProjectDto,
  ListProjectsQuery,
  ProjectDetailDto,
  ProjectSummaryDto,
  TransitionDto,
  UpdateProjectDto,
} from './projects.dto.js';
import { ProjectsService } from './projects.service.js';

@ApiTags('projects')
@ApiCookieAuth()
@ApiErrors(400, 401, 404)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  /** The writer's projects with today's pace for each, nearest deadline first. */
  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: ListProjectsQuery,
  ): Promise<ProjectSummaryDto[]> {
    return this.projects.list(user, query);
  }

  /** Start a new project (status PLANNING). */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateProjectDto): Promise<ProjectDetailDto> {
    return this.projects.create(user, dto);
  }

  /** A project with pace, burn-up chart and milestones. */
  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ProjectDetailDto> {
    return this.projects.get(user, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ): Promise<ProjectDetailDto> {
    return this.projects.update(user, id, dto);
  }

  /** Delete a project with its sessions and milestones. */
  @HttpCode(204)
  @Delete(':id')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.projects.remove(user, id);
  }

  /** Move the project through its lifecycle (start, revise, complete, pause, resume…). 409 when the action is not allowed from the current status. */
  @ApiErrors(409)
  @HttpCode(200)
  @Post(':id/transitions')
  transition(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransitionDto,
  ): Promise<ProjectDetailDto> {
    return this.projects.transition(user, id, dto.action);
  }
}
