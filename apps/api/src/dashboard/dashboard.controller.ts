import { Controller, Get, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { ApiErrors } from '../common/api-errors.js';
import { CurrentUser } from '../common/decorators.js';
import type { AuthUser } from '../common/types.js';
import { DashboardDto, StatsDto, StatsQuery } from './dashboard.dto.js';
import { DashboardService } from './dashboard.service.js';

@ApiTags('dashboard')
@ApiCookieAuth()
@ApiErrors(400, 401)
@Controller()
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  /** Today at a glance: targets for active projects, streak and the last seven days. */
  @Get('dashboard')
  get(@CurrentUser() user: AuthUser): Promise<DashboardDto> {
    return this.dashboard.dashboard(user);
  }

  /** A year of writing: heatmap days, monthly totals, best day and per-project totals. */
  @Get('stats')
  stats(@CurrentUser() user: AuthUser, @Query() query: StatsQuery): Promise<StatsDto> {
    return this.dashboard.stats(user, query.year);
  }
}
