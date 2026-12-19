import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, type Repository } from 'typeorm';
import type { AuthUser } from '../common/types.js';
import { Project, WritingSession } from '../database/entities.js';
import { addDays, eachDay, minDate, startOfWeek, todayIn } from '../domain/dates.js';
import { PROJECT_STATUSES, isActive } from '../domain/project-status.js';
import { computeStreak } from '../domain/streak.js';
import { ProgressService } from '../projects/progress.service.js';
import type { DashboardDto, StatsDto } from './dashboard.dto.js';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Project) private readonly projects: Repository<Project>,
    @InjectRepository(WritingSession) private readonly sessions: Repository<WritingSession>,
    private readonly progress: ProgressService,
  ) {}

  async dashboard(user: AuthUser): Promise<DashboardDto> {
    const today = todayIn(user.timezone);
    const active = await this.projects.find({
      where: { userId: user.id, status: In(PROJECT_STATUSES.filter(isActive)) },
      order: { deadline: 'ASC', createdAt: 'ASC' },
    });
    const [activeProjects, dailyWords, daysOff] = await Promise.all([
      this.progress.summarizeMany(user.id, active, today),
      this.progress.dailyTotalsForUser(user.id),
      this.progress.daysOffFor(user.id),
    ]);

    const weekStart = startOfWeek(today);
    let wordsThisWeek = 0;
    for (const d of eachDay(weekStart, today)) wordsThisWeek += dailyWords.get(d) ?? 0;

    return {
      today,
      isDayOff: daysOff.has(today),
      streakMinimum: user.streakMinimum,
      streak: computeStreak({ dailyWords, daysOff, minimum: user.streakMinimum, today }),
      wordsToday: dailyWords.get(today) ?? 0,
      todayTarget: activeProjects.reduce((sum, p) => sum + p.pace.todayTarget, 0),
      todayRemaining: activeProjects.reduce((sum, p) => sum + p.pace.todayRemaining, 0),
      wordsThisWeek,
      lastSevenDays: [...eachDay(addDays(today, -6), today)].map((date) => ({
        date,
        words: dailyWords.get(date) ?? 0,
        isDayOff: daysOff.has(date),
      })),
      activeProjects,
    };
  }

  async stats(user: AuthUser, year?: number): Promise<StatsDto> {
    const today = todayIn(user.timezone);
    const y = year ?? Number(today.slice(0, 4));
    const from = `${y}-01-01`;
    const to = `${y}-12-31`;
    const [dailyWords, daysOff, byProject] = await Promise.all([
      this.progress.dailyTotalsForUser(user.id, from, to),
      this.progress.daysOffFor(user.id),
      this.sessions
        .createQueryBuilder('s')
        .innerJoin('s.project', 'p')
        .select('p.id', 'projectId')
        .addSelect('p.title', 'title')
        .addSelect('SUM(GREATEST(s.words, 0))::int', 'words')
        .where('p.userId = :userId AND s.date BETWEEN :from AND :to', { userId: user.id, from, to })
        .groupBy('p.id')
        .addGroupBy('p.title')
        .orderBy('words', 'DESC')
        .getRawMany<{ projectId: string; title: string; words: number }>(),
    ]);

    const days = [...dailyWords.entries()]
      .filter(([, words]) => words > 0)
      .map(([date, words]) => ({ date, words }));
    const written = days;
    const totalWords = days.reduce((sum, d) => sum + d.words, 0);
    const byMonth = Array.from({ length: 12 }, () => 0);
    for (const d of days) byMonth[Number(d.date.slice(5, 7)) - 1]! += d.words;
    const bestDay = written.reduce<{ date: string; words: number } | null>(
      (best, d) => (best === null || d.words > best.words ? d : best),
      null,
    );

    return {
      year: y,
      totalWords,
      daysWritten: written.length,
      averagePerDayWritten: written.length ? Math.round(totalWords / written.length) : 0,
      bestDay,
      longestStreak: computeStreak({
        dailyWords,
        daysOff,
        minimum: user.streakMinimum,
        today: minDate(today, to),
      }).longest,
      byMonth,
      byProject: byProject
        .map((r) => ({ ...r, words: Number(r.words) }))
        .filter((r) => r.words > 0),
      days,
    };
  }
}
