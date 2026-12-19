# Architecture decision records

Decisions that shape Draftpace, written in the [MADR](https://adr.github.io/madr/) format. Add a
new record when a change is hard to reverse or surprising to a newcomer; copy the structure of an
existing one, give it the next number and link it here.

| #                                                          | Decision                                                         | Status   | Date       |
| ---------------------------------------------------------- | ---------------------------------------------------------------- | -------- | ---------- |
| [0001](0001-nestjs-api-and-react-spa-behind-one-origin.md) | NestJS API and a React SPA, served from one origin               | Accepted | 2026-12-19 |
| [0002](0002-typeorm-with-generated-sql-migrations.md)      | TypeORM with generated, reviewed SQL migrations (not Prisma)     | Accepted | 2026-12-19 |
| [0003](0003-database-sessions-in-an-httponly-cookie.md)    | Database sessions in an httpOnly cookie, passwords with Argon2id | Accepted | 2026-12-19 |
| [0004](0004-pace-computed-on-read-by-pure-functions.md)    | Pace, streaks and milestones computed on read by pure functions  | Accepted | 2026-12-19 |
