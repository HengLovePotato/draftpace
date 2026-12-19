/**
 * Demo data: `npm run db:seed`. Idempotent — the demo accounts are deleted and recreated,
 * other accounts are left alone. Dates are relative to "today" in the demo writer's time zone
 * so the dashboard always looks lived-in.
 *
 *   demo@draftpace.app   / draftpace-demo   (Maya, five projects, a running streak)
 *   sam@draftpace.app    / draftpace-demo   (Sam, a thesis that is behind schedule)
 */
import dataSource from './data-source.js';
import { DayOff, Milestone, Project, User, WritingSession } from './entities.js';
import { hashPassword } from '../auth/password.js';
import { addDays, eachDay, todayIn, weekdayBit, type IsoDate } from '../domain/dates.js';
import { milestoneReachDates } from '../domain/milestones.js';

export const DEMO_PASSWORD = 'draftpace-demo';
const MON_TO_SAT = 63;
const WEEKDAYS = 31;

/** Small deterministic PRNG so every seed run produces the same story. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface PlannedSession {
  date: IsoDate;
  words: number;
  minutes?: number;
  note?: string;
}

function writeDaily(
  rand: () => number,
  from: IsoDate,
  to: IsoDate,
  mask: number,
  daysOff: Set<IsoDate>,
  opts: { chance: number; min: number; max: number; mustWrite?: Set<IsoDate> },
): PlannedSession[] {
  const out: PlannedSession[] = [];
  for (const date of eachDay(from, to)) {
    if ((mask & weekdayBit(date)) === 0 || daysOff.has(date)) continue;
    if (!opts.mustWrite?.has(date) && rand() > opts.chance) continue;
    const words = Math.round((opts.min + rand() * (opts.max - opts.min)) / 10) * 10;
    out.push({ date, words, minutes: Math.max(10, Math.round(words / 22)) });
  }
  return out;
}

async function createProject(
  userId: string,
  data: Partial<Project> & Pick<Project, 'title' | 'targetWords' | 'startDate' | 'deadline'>,
  sessions: PlannedSession[],
  milestones: { title: string; targetWords: number; dueDate?: IsoDate }[] = [],
) {
  const em = dataSource.manager;
  const project = await em.save(em.create(Project, { userId, ...data }));
  const base = new Date();
  const saved = await em.save(
    sessions.map((s, i) =>
      em.create(WritingSession, {
        projectId: project.id,
        date: s.date,
        words: s.words,
        minutes: s.minutes ?? null,
        note: s.note ?? null,
        createdAt: new Date(base.getTime() + i),
      }),
    ),
  );
  const reached = milestoneReachDates(
    project.startDate,
    project.startingWords,
    saved,
    milestones.map((m) => m.targetWords),
  );
  await em.save(
    milestones.map((m) =>
      em.create(Milestone, {
        projectId: project.id,
        title: m.title,
        targetWords: m.targetWords,
        dueDate: m.dueDate ?? null,
        reachedOn: reached.get(m.targetWords) ?? null,
      }),
    ),
  );
  return project;
}

export async function seed() {
  const em = dataSource.manager;
  await em.delete(User, { email: 'demo@draftpace.app' });
  await em.delete(User, { email: 'sam@draftpace.app' });
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  // ── Maya ────────────────────────────────────────────────────────────────────────────────
  const timezone = 'Asia/Kuala_Lumpur';
  const today = todayIn(timezone);
  const rand = mulberry32(20261219);
  const maya = await em.save(
    em.create(User, {
      email: 'demo@draftpace.app',
      displayName: 'Maya',
      passwordHash,
      timezone,
      streakMinimum: 200,
    }),
  );

  const daysOff = new Set<IsoDate>([
    addDays(today, -24),
    addDays(today, -23),
    addDays(today, 12),
    addDays(today, 13),
  ]);
  await em.save(
    [...daysOff].map((date) =>
      em.create(DayOff, {
        userId: maya.id,
        date,
        reason: date < today ? 'Weekend away in Penang' : 'Year-end holiday',
      }),
    ),
  );

  // Keep a visible streak: the last nine days (until yesterday) always have words.
  const recent = new Set([...eachDay(addDays(today, -9), addDays(today, -1))]);
  const saltStart = addDays(today, -45);
  const salt = writeDaily(rand, saltStart, addDays(today, -1), 127, daysOff, {
    chance: 0.72,
    min: 450,
    max: 1500,
    mustWrite: recent,
  });
  salt.push({ date: today, words: 420, minutes: 25, note: 'Morning pages before work' });
  salt[salt.length - 4]!.note = 'Finally cracked the storm chapter';
  salt[salt.length - 9]!.note = 'Slow day — outlined chapter 14 instead';
  await createProject(
    maya.id,
    {
      title: 'The Salt Road',
      kind: 'NOVEL',
      status: 'DRAFTING',
      targetWords: 90_000,
      startingWords: 12_000,
      startDate: saltStart,
      deadline: addDays(today, 75),
      writingDays: MON_TO_SAT,
      notes:
        'Second draft of the caravan novel. Aim: finish the draft before the spring residency.',
    },
    salt,
    [
      { title: 'Act one complete', targetWords: 30_000 },
      { title: 'Midpoint: the well', targetWords: 45_000, dueDate: addDays(today, 10) },
      { title: 'Act two complete', targetWords: 65_000, dueDate: addDays(today, 45) },
      { title: 'Draft finished', targetWords: 90_000, dueDate: addDays(today, 75) },
    ],
  );

  const hoursStart = addDays(today, -21);
  const hours = writeDaily(rand, hoursStart, addDays(today, -1), 127, daysOff, {
    chance: 0.45,
    min: 300,
    max: 900,
  });
  hours.push({
    date: addDays(today, -3),
    words: -650,
    minutes: 50,
    note: 'Cut the dream sequence',
  });
  await createProject(
    maya.id,
    {
      title: 'Small Hours',
      kind: 'SHORT_STORY',
      status: 'REVISING',
      targetWords: 24_000,
      startingWords: 8_500,
      startDate: hoursStart,
      deadline: addDays(today, 9),
      writingDays: 127,
      notes: 'Six linked stories for the anthology call (deadline on the call page).',
    },
    hours,
    [
      { title: 'Four stories drafted', targetWords: 16_000 },
      { title: 'Submission length', targetWords: 24_000, dueDate: addDays(today, 9) },
    ],
  );

  await createProject(
    maya.id,
    {
      title: 'Field Notes on Tidepools',
      kind: 'NONFICTION',
      status: 'PLANNING',
      targetWords: 40_000,
      startDate: addDays(today, 3),
      deadline: addDays(today, 150),
      writingDays: WEEKDAYS,
      notes: 'Essay collection. Research first; drafting starts after the holidays.',
    },
    [],
    [{ title: 'Proposal chapters', targetWords: 8_000, dueDate: addDays(today, 40) }],
  );

  const sonnetsStart = addDays(today, -80);
  await createProject(
    maya.id,
    {
      title: 'Winter Sonnets',
      kind: 'OTHER',
      status: 'COMPLETE',
      targetWords: 3_600,
      startDate: sonnetsStart,
      deadline: addDays(today, -50),
      writingDays: 127,
      completedAt: new Date(`${addDays(today, -52)}T10:00:00Z`),
    },
    writeDaily(rand, sonnetsStart, addDays(today, -53), 127, new Set(), {
      chance: 0.6,
      min: 80,
      max: 260,
      mustWrite: new Set([addDays(today, -53)]),
    }).concat([{ date: addDays(today, -53), words: 900, note: 'Final pass' }]),
  );

  const thrillerStart = addDays(today, -70);
  await createProject(
    maya.id,
    {
      title: 'Untitled Thriller',
      kind: 'NOVEL',
      status: 'PAUSED',
      resumeStatus: 'DRAFTING',
      targetWords: 70_000,
      startDate: thrillerStart,
      deadline: addDays(today, 200),
      writingDays: MON_TO_SAT,
      notes: 'On hold until The Salt Road draft is done.',
    },
    writeDaily(rand, thrillerStart, addDays(today, -50), MON_TO_SAT, new Set(), {
      chance: 0.7,
      min: 400,
      max: 1100,
    }),
  );

  // ── Sam ─────────────────────────────────────────────────────────────────────────────────
  const samTz = 'Europe/London';
  const samToday = todayIn(samTz);
  const samRand = mulberry32(42);
  const sam = await em.save(
    em.create(User, {
      email: 'sam@draftpace.app',
      displayName: 'Sam',
      passwordHash,
      timezone: samTz,
      streakMinimum: 100,
    }),
  );
  const thesisStart = addDays(samToday, -60);
  await createProject(
    sam.id,
    {
      title: 'Thesis: Coastal Erosion Models',
      kind: 'THESIS',
      status: 'DRAFTING',
      targetWords: 60_000,
      startingWords: 9_000,
      startDate: thesisStart,
      deadline: addDays(samToday, 90),
      writingDays: WEEKDAYS,
      notes: 'Chapters 3–6. Supervisor meeting every second Friday.',
    },
    writeDaily(samRand, thesisStart, addDays(samToday, -2), WEEKDAYS, new Set(), {
      chance: 0.5,
      min: 200,
      max: 900,
    }),
    [
      { title: 'Methods chapter', targetWords: 25_000, dueDate: addDays(samToday, -5) },
      { title: 'Results chapter', targetWords: 42_000, dueDate: addDays(samToday, 40) },
    ],
  );

  return { users: 2, today };
}

// Run when executed directly (not when imported by tests).
if (/seed\.(ts|js)$/.test(process.argv[1] ?? '')) {
  await dataSource.initialize();
  const result = await seed();
  await dataSource.destroy();
  console.info(
    `Seeded ${result.users} demo accounts (today is ${result.today} in Asia/Kuala_Lumpur). ` +
      `Sign in as demo@draftpace.app / ${DEMO_PASSWORD}`,
  );
}
