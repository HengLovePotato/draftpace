# Database

PostgreSQL 16, accessed through TypeORM 1 ([ADR 0002](adr/0002-typeorm-with-generated-sql-migrations.md)).
The entities live in [`apps/api/src/database/entities.ts`](../apps/api/src/database/entities.ts);
the schema is created and changed only by the migrations in
[`apps/api/src/database/migrations/`](../apps/api/src/database/migrations/).

## Entity–relationship diagram

```mermaid
erDiagram
    users ||--o{ auth_sessions : "signs in with"
    users ||--o{ projects : owns
    users ||--o{ days_off : takes
    projects ||--o{ writing_sessions : "logs"
    projects ||--o{ milestones : "is split into"

    users {
        uuid id PK
        varchar email UK "lower-cased"
        varchar display_name
        text password_hash "Argon2id"
        varchar timezone "IANA, default UTC"
        int streak_minimum "1..100000"
        timestamptz created_at
        timestamptz updated_at
    }
    auth_sessions {
        uuid id PK
        uuid user_id FK
        char token_hash UK "SHA-256 of cookie token"
        timestamptz expires_at
        timestamptz created_at
    }
    projects {
        uuid id PK
        uuid user_id FK
        varchar title
        project_kind kind
        project_status status
        project_status resume_status "nullable"
        int target_words "1..10000000"
        int starting_words "0 <= x < target"
        date start_date
        date deadline ">= start_date"
        smallint writing_days "weekday bit mask 1..127"
        varchar notes "nullable"
        timestamptz completed_at "nullable"
    }
    writing_sessions {
        uuid id PK
        uuid project_id FK
        date date "writer's local date"
        int words "non-zero, may be negative"
        int minutes "nullable, 1..1440"
        varchar note "nullable"
        timestamptz created_at
    }
    milestones {
        uuid id PK
        uuid project_id FK
        varchar title
        int target_words "unique per project"
        date due_date "nullable"
        date reached_on "derived, nullable"
    }
    days_off {
        uuid id PK
        uuid user_id FK
        date date "unique per user"
        varchar reason "nullable"
    }
```

## Tables

### `users`

| Column                     | Type         | Notes                                             |
| -------------------------- | ------------ | ------------------------------------------------- |
| `id`                       | uuid PK      | `gen_random_uuid()`                               |
| `email`                    | varchar(254) | unique (`users_email_key`); stored lower-cased    |
| `display_name`             | varchar(80)  |                                                   |
| `password_hash`            | text         | Argon2id; never selected unless needed            |
| `timezone`                 | varchar(64)  | IANA zone, default `UTC`; decides what "today" is |
| `streak_minimum`           | integer      | words a day that keep a streak alive, default 100 |
| `created_at`, `updated_at` | timestamptz  |                                                   |

### `auth_sessions`

| Column       | Type        | Notes                                                  |
| ------------ | ----------- | ------------------------------------------------------ |
| `id`         | uuid PK     |                                                        |
| `user_id`    | uuid FK     | → `users`, `ON DELETE CASCADE`                         |
| `token_hash` | char(64)    | SHA-256 hex of the cookie token; unique                |
| `expires_at` | timestamptz | sessions past this are ignored and cleaned up on login |
| `created_at` | timestamptz |                                                        |

### `projects`

| Column                     | Type             | Notes                                                                |
| -------------------------- | ---------------- | -------------------------------------------------------------------- |
| `id`                       | uuid PK          |                                                                      |
| `user_id`                  | uuid FK          | → `users`, cascade                                                   |
| `title`                    | varchar(120)     |                                                                      |
| `kind`                     | `project_kind`   | NOVEL, SHORT_STORY, NONFICTION, THESIS, SCRIPT, OTHER                |
| `status`                   | `project_status` | PLANNING, DRAFTING, REVISING, PAUSED, COMPLETE, ABANDONED            |
| `resume_status`            | `project_status` | nullable; where a PAUSED project resumes                             |
| `target_words`             | integer          |                                                                      |
| `starting_words`           | integer          | words written before tracking; count toward the target               |
| `start_date`               | date             |                                                                      |
| `deadline`                 | date             |                                                                      |
| `writing_days`             | smallint         | weekday bit mask: Mon 1, Tue 2, Wed 4, Thu 8, Fri 16, Sat 32, Sun 64 |
| `notes`                    | varchar(2000)    | nullable                                                             |
| `completed_at`             | timestamptz      | set when completed, cleared on reopen                                |
| `created_at`, `updated_at` | timestamptz      |                                                                      |

### `writing_sessions`

| Column       | Type         | Notes                                                   |
| ------------ | ------------ | ------------------------------------------------------- |
| `id`         | uuid PK      |                                                         |
| `project_id` | uuid FK      | → `projects`, cascade                                   |
| `date`       | date         | calendar date in the writer's zone; never in the future |
| `words`      | integer      | words added; negative for cuts; never 0                 |
| `minutes`    | integer      | nullable                                                |
| `note`       | varchar(500) | nullable                                                |
| `created_at` | timestamptz  | orders sessions within a day                            |

### `milestones`

| Column         | Type         | Notes                                                        |
| -------------- | ------------ | ------------------------------------------------------------ |
| `id`           | uuid PK      |                                                              |
| `project_id`   | uuid FK      | → `projects`, cascade                                        |
| `title`        | varchar(120) |                                                              |
| `target_words` | integer      | at most the project target (checked in the service)          |
| `due_date`     | date         | nullable                                                     |
| `reached_on`   | date         | derived: first date the running total reached `target_words` |
| `created_at`   | timestamptz  |                                                              |

### `days_off`

| Column       | Type         | Notes                    |
| ------------ | ------------ | ------------------------ |
| `id`         | uuid PK      |                          |
| `user_id`    | uuid FK      | → `users`, cascade       |
| `date`       | date         | applies to every project |
| `reason`     | varchar(120) | nullable                 |
| `created_at` | timestamptz  |                          |

`typeorm_migrations` records which migrations have run.

## Constraints

| Constraint                                        | Rule                                                                      |
| ------------------------------------------------- | ------------------------------------------------------------------------- |
| `users_streak_minimum_check`                      | `streak_minimum BETWEEN 1 AND 100000`                                     |
| `projects_target_words_check`                     | `target_words BETWEEN 1 AND 10000000`                                     |
| `projects_starting_words_check`                   | `starting_words >= 0 AND starting_words < target_words`                   |
| `projects_dates_check`                            | `deadline >= start_date`                                                  |
| `projects_writing_days_check`                     | `writing_days BETWEEN 1 AND 127`                                          |
| `writing_sessions_words_check`                    | `words <> 0 AND words BETWEEN -100000 AND 100000`                         |
| `writing_sessions_minutes_check`                  | `minutes IS NULL OR minutes BETWEEN 1 AND 1440`                           |
| `milestones_target_words_check`                   | `target_words > 0`                                                        |
| `milestones_project_id_target_words_key`          | unique `(project_id, target_words)`                                       |
| `days_off_user_id_date_key`                       | unique `(user_id, date)`                                                  |
| `users_email_key`, `auth_sessions_token_hash_key` | unique                                                                    |
| All foreign keys                                  | `ON DELETE CASCADE`: deleting a user or project removes what hangs off it |

The same rules are validated earlier in the API (DTOs and services) so that clients get precise
400/409 messages; the constraints are the last line of defence.

## Indexes

| Index                                    | Serves                                                  |
| ---------------------------------------- | ------------------------------------------------------- |
| `users_email_key`                        | sign-in lookup                                          |
| `auth_sessions_token_hash_key`           | resolving the cookie on every request                   |
| `auth_sessions_user_id_idx`              | "sign out other browsers", cleanup                      |
| `auth_sessions_expires_at_idx`           | expired-session cleanup                                 |
| `projects_user_id_status_idx`            | project lists and the dashboard's active projects       |
| `writing_sessions_project_id_date_idx`   | per-project daily totals, session lists, running totals |
| `milestones_project_id_target_words_key` | milestone lists (ordered by words) and uniqueness       |
| `days_off_user_id_date_key`              | days-off lookups and idempotent inserts                 |

## Migrations

| Migration            | What it does                                                                   |
| -------------------- | ------------------------------------------------------------------------------ |
| `1797683870324-Init` | Creates the enum types, all six tables, constraints, indexes and foreign keys. |

Working with migrations (from the repository root):

```bash
npm run db:migrate                                        # apply pending migrations
npm run db:migration:generate --workspace apps/api -- AddWordGoalsToUsers
#   → writes src/database/migrations/<timestamp>-AddWordGoalsToUsers.ts
#   → review the SQL, then add the class to migrations/index.ts
npm run db:migration:check --workspace apps/api           # fails if entities and DB disagree (CI)
```

Generation compares the entities with the database in `DATABASE_URL`, so migrate first. Every
migration has a `down()` for local rollbacks; production changes should roll forward with a new
migration.

## Seed data

`npm run db:seed` deletes and recreates two demo accounts (other accounts are untouched). Dates
are relative to today in the demo writer's zone, and a fixed random seed makes every run produce
the same story: five projects across all lifecycle states, a running streak, days off past and
upcoming, reached and late milestones, and a second writer whose thesis is behind schedule.
