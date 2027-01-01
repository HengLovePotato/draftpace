<div align="center">

<img src="apps/web/public/favicon.svg" alt="" width="64" height="64" />

# Draftpace

**Writing goals that pace themselves.** Set a word target and a deadline, log your sessions, and
get a daily target that adapts to your writing days, your days off and your real pace.

[![CI](https://github.com/HengLovePotato/draftpace/actions/workflows/ci.yml/badge.svg)](https://github.com/HengLovePotato/draftpace/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-12-e0234e?logo=nestjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169e1?logo=postgresql&logoColor=white)

![Draftpace today screen](docs/screenshots/dashboard.png)

</div>

## Why

"Write 80,000 words by March" is a goal; "write 766 words today" is a plan. Most writers do that
division once, in a notebook, and then life happens: a sick day, a holiday, a week of revision
cuts, a burst of 3,000 words on a Sunday. The notebook number goes stale and stops being useful.

Draftpace keeps the division honest. It knows which weekdays you write, which days you are off
and what you have actually logged, and every morning it works out what today needs to be — plus
whether you are ahead, on track or behind, and when you will finish at your recent pace.

## Features

- **Adaptive daily target** — words still needed ÷ writing days left, fixed at the start of the
  day so a good session lowers tomorrow's target, not today's. Rest days ask for nothing.
- **Writing days and days off** — pick the weekdays you write per project; add holidays or sick
  days once and every project's pace skips them.
- **Ahead / on track / behind** — a plan line across your writing days with one day's slack, a
  burn-up chart and a projected finish from the last 14 days.
- **Log either way** — type the words you just wrote, or the document's new total and let the
  server work out the difference (cuts are fine).
- **Project lifecycle** — Planning → Drafting → Revising → Complete, with Pause/Resume (remembers
  where you were), Abandon/Revive and Reopen; the first logged words start the draft.
- **Milestones** — word-count checkpoints with optional due dates, reach dates recalculated when
  sessions change, late ones flagged.
- **Streaks across projects** — days you hit your own minimum; days off are skipped, today never
  breaks a streak before it is over, and revision cuts never cost you a day.
- **Stats** — a year heatmap, monthly totals, best day, longest streak and words per project.
- **Your time zone** — "today" is your today, wherever the server runs.
- **Accounts** — Argon2id passwords, httpOnly session cookies, rate-limited sign-in, change
  password signs out other browsers.
- **Works on a phone** — bottom navigation and one-field logging.

## Screenshots

| Project page                                                | Stats                                                  |
| ----------------------------------------------------------- | ------------------------------------------------------ |
| ![Project with burn-up chart](docs/screenshots/project.png) | ![Year heatmap and totals](docs/screenshots/stats.png) |
| **Projects**                                                | **Settings and days off**                              |
| ![Project list](docs/screenshots/projects.png)              | ![Settings](docs/screenshots/settings.png)             |

<p align="center"><img src="docs/screenshots/mobile-dashboard.png" alt="Today screen on a phone" width="300" /></p>

## Tech stack

| Layer       | Technology                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------- |
| Web app     | React 19, React Router 8, TanStack Query 5, Tailwind CSS 4, Vite 8, Fraunces variable font  |
| API         | NestJS 12 (Express 5), class-validator, `@nestjs/swagger`, `@nestjs/throttler`, helmet      |
| Persistence | TypeORM 1, PostgreSQL 16, generated SQL migrations                                          |
| Auth        | Argon2id (`@node-rs/argon2`), opaque session token in an httpOnly cookie                    |
| Language    | TypeScript 6 (ESM throughout), Node 22                                                      |
| Tests       | Vitest 5 (API unit + integration with supertest, web with Testing Library), Playwright      |
| Tooling     | npm workspaces, ESLint 10 + typescript-eslint, Prettier, GitHub Actions, Dependabot, Docker |

## Architecture

A React single-page app talks JSON to a NestJS API, which owns all business rules and stores data
in PostgreSQL. The browser only sees one origin: Vite (development) or nginx (Docker) proxies
`/api` to the API. The pace, streak, milestone and lifecycle rules are pure functions in
`apps/api/src/domain/`, computed on every read so they always match the stored data.

```mermaid
flowchart TB
    writer["<b>Writer</b><br/>[Person]"]

    subgraph boundary["Draftpace [system boundary]"]
        direction TB
        web["<b>Web app</b><br/>[Container: React 19, Vite, TanStack Query,<br/>served by nginx]<br/>Screens for today, projects, stats, settings"]
        api["<b>API</b><br/>[Container: NestJS 12, TypeORM, Node 22]<br/>REST /api, validation, auth,<br/>pace and streak logic"]
        db[("<b>Database</b><br/>[Container: PostgreSQL 16]<br/>Users, sessions, projects,<br/>writing sessions, milestones, days off")]
    end

    writer -- "Uses<br/>[HTTPS]" --> web
    web -- "JSON over /api, session cookie<br/>[HTTP, proxied same-origin]" --> api
    api -- "Reads and writes<br/>[SQL / TCP 5432]" --> db

    classDef person fill:#24365c,stroke:#1a2846,color:#ffffff
    classDef container fill:#4f6aa0,stroke:#24365c,color:#ffffff
    classDef store fill:#8fa3c8,stroke:#24365c,color:#1f2633
    class writer person
    class web,api container
    class db store
    style boundary fill:#f7f3ec,stroke:#6b6558,stroke-dasharray: 6 4
```

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): C4 context/container/component views,
sequence diagrams, the lifecycle state machine, data-flow diagrams, the exact pace rules and the
known limitations.

## Quick start

### With Docker

```bash
git clone https://github.com/HengLovePotato/draftpace.git
cd draftpace
docker compose up --build
```

Open <http://localhost:8080> and sign in with a [demo account](#demo-accounts). The API is on
<http://localhost:3000/api> with Swagger UI at <http://localhost:3000/api/docs>.

### Locally

Requirements: Node.js 22.12+ and PostgreSQL 16.

```bash
# 1. Database (any PostgreSQL 16; or start just this service with `docker compose up -d db`)
createuser -P draftpace            # password: draftpace
createdb -O draftpace draftpace
createdb -O draftpace draftpace_test

# 2. Install, configure, migrate, seed
npm install
cp apps/api/.env.example apps/api/.env       # Windows PowerShell: Copy-Item apps/api/.env.example apps/api/.env
npm run db:migrate
npm run db:seed

# 3. Run API (:3000) and web (:5173) together
npm run dev
```

Open <http://localhost:5173>.

## Demo accounts

| Email                | Password         | What is there                                                                        |
| -------------------- | ---------------- | ------------------------------------------------------------------------------------ |
| `demo@draftpace.app` | `draftpace-demo` | Maya: five projects in every lifecycle state, a running streak, days off, milestones |
| `sam@draftpace.app`  | `draftpace-demo` | Sam: a thesis that has fallen behind, with a late milestone                          |

The seed is relative to today's date, so the demo always looks current. Re-running it resets only
these two accounts.

## Configuration

API (`apps/api/.env`, or environment variables in Docker):

| Variable            | Default                                                          | Purpose                                                      |
| ------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------ |
| `DATABASE_URL`      | — (required)                                                     | PostgreSQL connection for the API, migrations and seed       |
| `TEST_DATABASE_URL` | `postgresql://draftpace:draftpace@localhost:5432/draftpace_test` | Database wiped and used by the integration tests             |
| `PORT`              | `3000`                                                           | API port                                                     |
| `CORS_ORIGINS`      | empty (CORS off)                                                 | Comma-separated origins allowed to call the API with cookies |
| `COOKIE_SECURE`     | `false`                                                          | Add `Secure` to the session cookie (set `true` behind HTTPS) |
| `SESSION_TTL_DAYS`  | `30`                                                             | How long a sign-in lasts                                     |
| `AUTH_RATE_LIMIT`   | `10`                                                             | Register/login attempts per IP per minute                    |
| `SEED_DEMO`         | `true` in `docker-compose.yml`                                   | Docker only: reseed the demo accounts on every API start     |

Web (`apps/web/.env`, development only): `API_URL` (default `http://localhost:3000`) is where the
Vite dev/preview server proxies `/api`. End-to-end tests read `PW_CHROMIUM_PATH` to use an
installed Chrome.

## Scripts

Run from the repository root.

| Script                            | What it does                                                      |
| --------------------------------- | ----------------------------------------------------------------- |
| `npm run dev`                     | API (watch mode) and web dev server together                      |
| `npm run build`                   | Build the API (`apps/api/dist`) and the web app (`apps/web/dist`) |
| `npm run lint`                    | ESLint across the monorepo                                        |
| `npm run format` / `format:check` | Prettier write / check                                            |
| `npm run typecheck`               | TypeScript in both workspaces                                     |
| `npm test`                        | API unit + integration tests and web component tests              |
| `npm run test:e2e`                | Playwright journeys (desktop + mobile) against the built apps     |
| `npm run db:migrate`              | Apply pending migrations                                          |
| `npm run db:seed`                 | Recreate the demo accounts                                        |
| `npm run openapi:export`          | Regenerate `docs/openapi.yaml` from the API                       |

API workspace extras: `db:migration:generate -- <Name>`, `db:migration:check`, `test:unit`,
`test:integration` (use `--workspace apps/api`).

## Project structure

```text
draftpace/
├── apps/
│   ├── api/                      NestJS REST API
│   │   ├── src/
│   │   │   ├── domain/           pure rules: pace, streak, lifecycle, milestones, dates (+ unit tests)
│   │   │   ├── auth/             register/login/logout, guard, Argon2id, session tokens
│   │   │   ├── projects/         projects, transitions, ProgressService
│   │   │   ├── sessions/         writing sessions
│   │   │   ├── milestones/       milestones and reach-date recalculation
│   │   │   ├── days-off/         days off
│   │   │   ├── dashboard/        today dashboard and yearly stats
│   │   │   ├── database/         entities, migrations, data source, migrate/seed scripts
│   │   │   ├── common/ config/ health/
│   │   │   ├── app.module.ts app.setup.ts main.ts openapi-export.ts
│   │   ├── test/                 integration tests (supertest + PostgreSQL)
│   │   └── Dockerfile
│   └── web/                      React SPA
│       ├── src/ (api/ components/ pages/ lib/ test/)
│       ├── nginx.conf
│       └── Dockerfile
├── e2e/                          Playwright journeys
├── docs/                         architecture, database, API, OpenAPI, ADRs, diagrams, screenshots
├── .github/                      CI workflow, Dependabot, issue and PR templates
├── docker-compose.yml
└── package.json                  npm workspaces + shared tooling
```

## Testing

| Suite           | Where                         | Count | Runs against                                |
| --------------- | ----------------------------- | ----- | ------------------------------------------- |
| API unit        | `apps/api/src/**/*.spec.ts`   | 47    | pure functions                              |
| API integration | `apps/api/test/*.int.test.ts` | 36    | the Nest app + real PostgreSQL              |
| Web component   | `apps/web/src/**/*.test.tsx?` | 25    | jsdom + Testing Library                     |
| End-to-end      | `e2e/*.spec.ts`               | 5     | built API + web, Chrome (desktop + Pixel 7) |

Every end-to-end test fails on any browser console error or unexpected HTTP error. CI runs all of
them plus lint, formatting, typecheck, a migration drift check, an OpenAPI drift check, the build
and a Docker compose smoke test.

## Deployment

The compose file is a complete single-host deployment: PostgreSQL with a volume, the API (applies
migrations on start) and nginx serving the web build and proxying `/api`. Before exposing it,
set `SEED_DEMO=false`, `COOKIE_SECURE=true` behind HTTPS and a real database password, and stop
publishing port 5432 — see [HOW-TO → Deploy behind HTTPS](docs/HOW-TO.md#deploy-behind-https).

The Docker images were not built in the environment this release was prepared in (no Docker
daemon was available there); the CI workflow builds both images and smoke-tests the stack.

## Roadmap

- Generated TypeScript client from `openapi.yaml` for the web app
- Password reset and email verification
- Import word counts from a document (`.docx`, Markdown) or an editor plugin
- Writing groups: share a project's progress read-only with a friend or supervisor
- Sprint timer that logs a session when it ends
- Per-day materialised totals if histories grow very large (see ADR 0004)

## Contributing

Contributions are welcome — read [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow, commit
conventions and checks, and follow the [code of conduct](CODE_OF_CONDUCT.md). Report security
issues privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
