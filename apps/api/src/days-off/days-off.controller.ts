import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { ApiErrors } from '../common/api-errors.js';
import { CurrentUser } from '../common/decorators.js';
import type { AuthUser } from '../common/types.js';
import { CreateDayOffDto, DayOffDto, ListDaysOffQuery } from './days-off.dto.js';
import { DaysOffService } from './days-off.service.js';

@ApiTags('days off')
@ApiCookieAuth()
@ApiErrors(400, 401)
@Controller('days-off')
export class DaysOffController {
  constructor(private readonly daysOff: DaysOffService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListDaysOffQuery): Promise<DayOffDto[]> {
    return this.daysOff.list(user.id, query);
  }

  /** Mark a day (or a range with `until`) as a day off for every project. Returns the days off in that range. */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateDayOffDto): Promise<DayOffDto[]> {
    return this.daysOff.create(user.id, dto);
  }

  @HttpCode(204)
  @Delete(':id')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.daysOff.remove(user.id, id);
  }
}
