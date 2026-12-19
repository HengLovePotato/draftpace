---
status: accepted
date: 2026-12-19
---

# TypeORM with generated, reviewed SQL migrations (not Prisma)

## Context and problem statement

The API needs an ORM for PostgreSQL with versioned migrations, CHECK constraints, enums and
row locks (`SELECT … FOR UPDATE`) for concurrent session logging. Prisma 7 was the first choice
for this stack. While building, the Prisma CLI had to download its native schema engine from
`binaries.prisma.sh` for `migrate` and even for `generate`, and that host was not reachable from
the build environment. Which persistence layer should the API use?

## Decision drivers

- Migrations must be generated and applied with nothing but npm packages (offline-friendly CI,
  locked-down corporate networks, air-gapped hosts).
- CHECK constraints and enum types should live in the schema, not only in application code.
- Pessimistic locks and raw aggregate queries must be easy.
- Works with NestJS dependency injection out of the box.

## Considered options

1. **TypeORM 1.x** with `@nestjs/typeorm`
2. Prisma 7 with driver adapters
3. Drizzle ORM or Kysely

## Decision outcome

Chosen option: **TypeORM**. Entities in `apps/api/src/database/entities.ts` declare every column
type and name explicitly (so they do not depend on emitted decorator metadata and work under
tsx) and carry their CHECK constraints with `@Check`. Migrations are generated from the
difference between the entities and a database (`npm run db:migration:generate -- Name`),
reviewed, committed and registered explicitly in `migrations/index.ts`. CI runs
`db:migration:check`, which fails if the entities and migrations drift apart.

### Consequences

- Good: the whole toolchain is plain JavaScript; nothing is downloaded at install or migrate time.
- Good: `FOR UPDATE` locks, `orIgnore()` inserts and aggregate query builders are first-class.
- Good: generated SQL is readable and reviewable in pull requests.
- Bad: TypeORM's types are looser than Prisma's generated client (raw query results are typed by
  hand).
- Neutral: Drizzle and Kysely are already used in other projects of this portfolio; TypeORM
  also fits Nest's module system most naturally.
