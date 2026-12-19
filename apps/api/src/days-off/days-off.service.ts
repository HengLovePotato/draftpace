import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, LessThanOrEqual, MoreThanOrEqual, type Repository } from 'typeorm';
import { DayOff } from '../database/entities.js';
import { diffDays, eachDay } from '../domain/dates.js';
import type { CreateDayOffDto, DayOffDto, ListDaysOffQuery } from './days-off.dto.js';

const MAX_RANGE_DAYS = 60;

const toDto = (d: DayOff): DayOffDto => ({ id: d.id, date: d.date, reason: d.reason });

@Injectable()
export class DaysOffService {
  constructor(@InjectRepository(DayOff) private readonly daysOff: Repository<DayOff>) {}

  async list(userId: string, q: ListDaysOffQuery): Promise<DayOffDto[]> {
    const date =
      q.from && q.to
        ? Between(q.from, q.to)
        : q.from
          ? MoreThanOrEqual(q.from)
          : q.to
            ? LessThanOrEqual(q.to)
            : undefined;
    const rows = await this.daysOff.find({
      where: { userId, ...(date ? { date } : {}) },
      order: { date: 'ASC' },
    });
    return rows.map(toDto);
  }

  /** Adds one day or a range; dates that are already days off are left as they are. */
  async create(userId: string, dto: CreateDayOffDto): Promise<DayOffDto[]> {
    const until = dto.until ?? dto.date;
    if (until < dto.date) throw new BadRequestException('until must be on or after date.');
    if (diffDays(dto.date, until) >= MAX_RANGE_DAYS) {
      throw new BadRequestException(`A range can cover at most ${MAX_RANGE_DAYS} days.`);
    }
    const dates = [...eachDay(dto.date, until)];
    await this.daysOff
      .createQueryBuilder()
      .insert()
      .into(DayOff)
      .values(dates.map((date) => ({ userId, date, reason: dto.reason ?? null })))
      .orIgnore()
      .execute();
    const rows = await this.daysOff.find({
      where: { userId, date: Between(dto.date, until) },
      order: { date: 'ASC' },
    });
    return rows.map(toDto);
  }

  async remove(userId: string, id: string): Promise<void> {
    const result = await this.daysOff.delete({ id, userId });
    if (!result.affected) throw new NotFoundException('Day off not found.');
  }
}
