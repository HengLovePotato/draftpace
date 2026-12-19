---
status: accepted
date: 2026-12-19
---

# Pace, streaks and milestones computed on read by pure functions

## Context and problem statement

The heart of Draftpace is arithmetic over dates: today's target, ahead/behind, projected finish,
streaks across projects, milestone reach dates. These numbers depend on the writer's time zone,
weekday plan, days off and every session, any of which can be edited after the fact. Where and
when should they be computed?

## Decision drivers

- Correctness after edits: changing a session from last week, adding a day off or switching
  time zone must update every figure consistently.
- Testability: the rules should be unit-tested exhaustively without a database.
- Simplicity: no background jobs or cache invalidation.

## Considered options

1. **Pure functions in `src/domain/` fed by small aggregate queries on every read**
2. Stored aggregates (daily totals, streak counters) updated on write
3. SQL views / window functions

## Decision outcome

Chosen option: **1**. `pace.ts`, `streak.ts`, `milestones.ts` and `project-status.ts` are pure
TypeScript modules with no Nest or TypeORM imports. Services load daily totals with `GROUP BY`
queries and pass them in, together with "today" computed in the writer's IANA time zone. The one
derived value that _is_ stored, `milestones.reached_on`, is recomputed from scratch inside the
same transaction as any session change, with the project row locked.

Two product rules fell out of making these functions explicit:

- **Today's target is fixed at the start of the day** (words still needed ÷ writing days left,
  today included), so writing more today lowers tomorrow's target rather than today's.
- **Streaks and activity count words written** (positive sessions). Cuts made while revising
  lower a project's net total but never cost a streak day.

### Consequences

- Good: 47 unit tests cover the rules directly; integration tests only check wiring.
- Good: no stale caches; every response reflects the current data.
- Bad: each dashboard request aggregates the writer's history. That is a few thousand rows for a
  prolific writer; a per-day materialised total is the documented next step if it ever matters.
