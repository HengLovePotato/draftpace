# Architecture

This document explains how Draftpace is put together and why. It follows the
[C4 model](https://c4model.com/) from the outside in, then walks through the key flows, the pace
rules, cross-cutting concerns, deployment and known limitations. Decisions are recorded in
[`adr/`](adr/README.md).

## Goals and constraints

| Goal                      | What it means here                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Honest numbers            | Today's target, the ahead/behind verdict and the projection must always agree with the sessions and settings as stored.                    |
| The writer's day, not UTC | "Today" is computed in each writer's IANA time zone; dates are stored as plain calendar dates.                                             |
| Testable rules            | All pace, streak and lifecycle rules are pure functions with unit tests ([ADR 0004](adr/0004-pace-computed-on-read-by-pure-functions.md)). |
| One-command run           | `docker compose up --build` starts db + api + web with demo data.                                                                          |
| Small and conventional    | A NestJS API, a React SPA, PostgreSQL. No queues, caches or background jobs.                                                               |

## System context (C4 level 1)

A writer uses Draftpace in a browser. There are no external systems: no email, no payment, no
third-party identity provider.

```mermaid
flowchart TB
    writer["<b>Writer</b><br/>[Person]<br/>Novelist, student or anyone with a<br/>word target and a deadline"]
    system["<b>Draftpace</b><br/>[Software system]<br/>Tracks writing projects and sessions and<br/>works out an adaptive daily pace"]
    writer -- "Plans projects, logs words,<br/>checks today's target<br/>[HTTPS, browser]" --> system

    classDef person fill:#24365c,stroke:#1a2846,color:#ffffff
    classDef sys fill:#4f6aa0,stroke:#24365c,color:#ffffff
    class writer person
    class system sys
```

## Containers (C4 level 2)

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

| Container | Technology                                                                          | Responsibility                                                                       |
| --------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Web app   | React 19, React Router 8, TanStack Query 5, Tailwind CSS 4, Vite 8; nginx in Docker | Screens, client-side validation, caching and refetching of API data.                 |
| API       | NestJS 12 (Express 5), TypeORM 1, class-validator, Node 22                          | REST endpoints under `/api`, authentication, authorisation, the pace logic, OpenAPI. |
| Database  | PostgreSQL 16                                                                       | Durable state, constraints, row locks.                                               |

The browser only talks to one origin: Vite (dev) or nginx (Docker) proxies `/api` to the API, so
the session cookie is first-party ([ADR 0001](adr/0001-nestjs-api-and-react-spa-behind-one-origin.md)).

## Components of the API (C4 level 3)

```mermaid
block-beta
  columns 1
  web["Web app — React container"]
  space
  block:pipeline:1
    columns 4
    helmet["helmet + cookie-parser"]
    guard["AuthGuard (global): dp_session → writer"]
    throttle["ThrottlerGuard: auth routes"]
    pipe["ValidationPipe: DTO whitelist"]
  end
  space
  block:controllers:1
    columns 6
    authc["Auth controller"]
    projc["Projects controller"]
    sessc["Sessions controller"]
    milc["Milestones controller"]
    offc["Days-off controller"]
    dashc["Dashboard + Stats controller"]
  end
  space
  block:services:1
    columns 7
    auths["AuthService"]
    projs["ProjectsService"]
    sesss["SessionsService"]
    mils["MilestonesService"]
    offs["DaysOffService"]
    prog["ProgressService"]
    dashs["DashboardService"]
  end
  space
  block:lower:1
    columns 2
    block:domain:1
      columns 5
      pace["pace.ts"]
      streak["streak.ts"]
      status["project-status.ts"]
      ms["milestones.ts"]
      dates["dates.ts"]
    end
    orm["TypeORM entities, repositories, migrations"]
  end
  space
  db[("PostgreSQL container")]

  web --> pipeline
  pipeline --> controllers
  controllers --> services
  services --> lower
  lower --> db

  classDef box fill:#e4e9f3,stroke:#24365c,color:#1f2633
  classDef pure fill:#e3f0e5,stroke:#3f7a4f,color:#1f2633
  class helmet,guard,throttle,pipe,authc,projc,sessc,milc,offc,dashc,auths,projs,sesss,mils,offs,prog,dashs,orm box
  class pace,streak,status,ms,dates pure
```

| Layer       | Where                                     | Rules                                                                                                                                                                                         |
| ----------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pipeline    | `app.setup.ts`, `auth/auth.guard.ts`      | helmet headers, cookie parsing, global `AuthGuard`, `ValidationPipe` (whitelist + forbid unknown fields), `ThrottlerGuard` on auth routes, a filter mapping constraint violations to 400/409. |
| Controllers | `*/**.controller.ts`                      | HTTP shape only: params, status codes, OpenAPI doc comments. No business logic.                                                                                                               |
| Services    | `*/**.service.ts`                         | Ownership checks (`WHERE user_id = :me`, 404 otherwise), transactions, row locks, calling domain functions.                                                                                   |
| Domain      | `src/domain/*.ts`                         | Pure functions: `pace.ts`, `streak.ts`, `project-status.ts`, `milestones.ts`, `dates.ts`.                                                                                                     |
| Persistence | `src/database/entities.ts`, `migrations/` | TypeORM entities with explicit columns and CHECK constraints; generated SQL migrations.                                                                                                       |

Which controller uses which service: Auth → AuthService; Projects → ProjectsService (→ ProgressService,
MilestonesService); Sessions → SessionsService (→ MilestonesService); Milestones → MilestonesService;
Days off → DaysOffService; Dashboard/Stats → DashboardService (→ ProgressService).

## Frontend structure

```text
apps/web/src
├── main.tsx, App.tsx      entry; router + QueryClientProvider
├── routes.tsx             route table, QueryClient (401 → signed out)
├── api/                   fetch wrapper (ApiError), response types, TanStack Query hooks
├── components/            Layout (auth gate, nav), QuickLog, ProjectForm, Charts (burn-up,
│                          week bars, heatmap), Badges, ProgressBar, WeekdayPicker, Feedback
├── pages/                 Auth, Dashboard, Projects (+new/edit), Project, Stats, Settings, NotFound
└── lib/                   formatting, validation, heatmap scale, safe redirects
```

- **Server state lives in TanStack Query.** Every mutation invalidates the queries whose numbers
  it can move (dashboard, project lists, the project, its sessions, stats). There is no global
  client store.
- **Auth gate.** `AppLayout` asks `GET /api/auth/session` and redirects to `/login?next=…` when
  nobody is signed in; any 401 later clears the cached user. `next` is only followed when it is a
  same-site path.
- **Charts are hand-written SVG** with accessible names that summarise them.
- **Mobile first.** A bottom tab bar replaces the header navigation below 640 px; the e2e suite
  checks there is no horizontal overflow on a phone viewport.

## Key flows

### Signing in

```mermaid
sequenceDiagram
    autonumber
    actor W as Writer
    participant B as Web app
    participant N as nginx / Vite proxy
    participant A as API (AuthController)
    participant S as AuthService
    participant D as PostgreSQL

    W->>B: open Draftpace
    B->>N: GET /api/auth/session
    N->>A: forward (no cookie)
    A-->>B: 200 {"user": null}
    B-->>W: redirect to /login
    W->>B: email + password
    B->>N: POST /api/auth/login
    N->>A: forward
    Note over A: ThrottlerGuard: AUTH_RATE_LIMIT per minute
    A->>S: login(dto)
    S->>D: SELECT user (with password_hash) by email
    alt unknown email
        S->>S: verify against a dummy hash (same timing)
        S-->>A: 401 Email or password is incorrect
    else wrong password
        S-->>A: 401 Email or password is incorrect
    else password ok
        S->>S: token = 32 random bytes
        S->>D: INSERT auth_sessions (sha256(token), expires_at)
        S->>D: DELETE this user's expired sessions
        S-->>A: user + token
        A-->>B: 200 user, Set-Cookie dp_session (HttpOnly, SameSite=Lax)
    end
    B->>N: GET /api/dashboard (cookie)
    N->>A: forward
    Note over A: AuthGuard: sha256(cookie) → auth_sessions where expires_at > now()
    A-->>B: 200 dashboard
```

### Logging words (the core flow)

The quick-log field accepts either the words just written or the document's new running total;
the server turns a total into a difference while holding a lock on the project row, so two tabs
logging at once cannot double count.

```mermaid
sequenceDiagram
    autonumber
    actor W as Writer
    participant B as Web app (QuickLog)
    participant C as SessionsController
    participant S as SessionsService
    participant M as MilestonesService
    participant D as PostgreSQL

    W->>B: types "New total: 24,350"
    B->>C: POST /api/projects/{id}/sessions {"totalWords": 24350}
    Note over C: ValidationPipe: exactly-one check, ranges, date not in future
    C->>S: create(user, projectId, dto)
    S->>D: BEGIN
    S->>D: SELECT project WHERE id AND user_id FOR UPDATE
    alt not found / other writer
        S-->>C: 404 Project not found
    else PAUSED, COMPLETE or ABANDONED
        S-->>C: 409 resume or reopen it to log words
    else active
        S->>D: SELECT starting_words + SUM(words)
        S->>S: words = 24350 − current total
        S->>D: INSERT writing_sessions (date = today in writer's zone)
        opt project was PLANNING
            S->>D: UPDATE projects SET status = DRAFTING
        end
        S->>M: recompute(project)
        M->>D: SELECT milestones, sessions
        M->>M: milestoneReachDates()
        M->>D: UPDATE milestones SET reached_on
        S->>D: COMMIT
        S-->>C: 201 session
    end
    C-->>B: response
    B->>B: invalidate dashboard, project, sessions, stats queries
    B->>C: GET /api/dashboard (refetch)
    C-->>B: new todayRemaining, streak, pace
    B-->>W: "Logged +850 words"
```

### Building the dashboard

```mermaid
sequenceDiagram
    autonumber
    participant B as Web app
    participant C as DashboardController
    participant S as DashboardService
    participant P as ProgressService
    participant F as pace.ts / streak.ts
    participant D as PostgreSQL

    B->>C: GET /api/dashboard
    C->>S: dashboard(user)
    S->>S: today = todayIn(user.timezone)
    S->>D: active projects (PLANNING, DRAFTING, REVISING)
    par aggregates
        S->>P: summarizeMany(projects)
        P->>D: daily net totals per project (GROUP BY project, date)
        P->>D: days off
        P->>F: computePace(input) per project
    and
        S->>P: dailyTotalsForUser (words written, cuts ignored)
    end
    S->>F: computeStreak(dailyWords, daysOff, minimum, today)
    S-->>C: today, targets, streak, last 7 days, projects with pace
    C-->>B: 200 JSON
```

## Project lifecycle

```mermaid
%% Project lifecycle (state diagram drawn as a flowchart for a readable layout).
flowchart LR
    start((" ")) -- create --> PLANNING
    subgraph active["Active — words can be logged"]
        PLANNING(["PLANNING"])
        DRAFTING(["DRAFTING"])
        REVISING(["REVISING"])
    end
    PLANNING -- "start /<br/>first words logged" --> DRAFTING
    DRAFTING -- revise --> REVISING
    REVISING -- redraft --> DRAFTING
    DRAFTING -- complete --> COMPLETE(["COMPLETE"])
    REVISING -- complete --> COMPLETE
    COMPLETE -- reopen --> REVISING
    active <-- "pause / resume" --> PAUSED(["PAUSED<br/>remembers resume_status"])
    active -- abandon --> ABANDONED(["ABANDONED"])
    PAUSED -- abandon --> ABANDONED
    ABANDONED -- revive --> PLANNING

    classDef st fill:#e4e9f3,stroke:#24365c,color:#1f2633
    classDef done fill:#e3f0e5,stroke:#3f7a4f,color:#1f2633
    classDef stop fill:#f8e4dd,stroke:#b4472a,color:#1f2633
    classDef hold fill:#fbefd9,stroke:#a86b12,color:#1f2633
    class PLANNING,DRAFTING,REVISING st
    class COMPLETE done
    class ABANDONED stop
    class PAUSED hold
    style start fill:#1f2633,stroke:#1f2633
    style active fill:#f7f3ec,stroke:#6b6558,stroke-dasharray: 5 4
```

| Action     | From                                 | To                                                  |
| ---------- | ------------------------------------ | --------------------------------------------------- |
| `start`    | PLANNING                             | DRAFTING (also automatic on the first logged words) |
| `revise`   | DRAFTING                             | REVISING                                            |
| `redraft`  | REVISING                             | DRAFTING                                            |
| `complete` | DRAFTING, REVISING                   | COMPLETE (sets `completed_at`)                      |
| `pause`    | PLANNING, DRAFTING, REVISING         | PAUSED (remembers `resume_status`)                  |
| `resume`   | PAUSED                               | the remembered status                               |
| `abandon`  | PLANNING, DRAFTING, REVISING, PAUSED | ABANDONED                                           |
| `reopen`   | COMPLETE                             | REVISING (clears `completed_at`)                    |
| `revive`   | ABANDONED                            | PLANNING                                            |

Any other combination answers **409 Conflict**. Words can only be logged while the project is
PLANNING, DRAFTING or REVISING.

## Pace rules

Implemented in [`apps/api/src/domain/pace.ts`](../apps/api/src/domain/pace.ts) and
[`streak.ts`](../apps/api/src/domain/streak.ts):

1. **Writing day** — a date whose weekday is in the project's `writing_days` bit mask
   (Mon = 1 … Sun = 64) and that is not one of the writer's days off.
2. **Today's target** — fixed at the start of the day: words still needed when the day began ÷
   writing days left including today, rounded up. Writing more today lowers tomorrow's target,
   not today's. On a rest day the target is 0. After the deadline the whole remainder is due.
3. **Plan line** — linear across writing days from `start_date` to `deadline`, starting at
   `starting_words`.
4. **Verdict** — compare the running total with the plan line at the end of yesterday, with one
   planned day's words of slack: `ahead`, `on_track` or `behind`; plus `done`, `overdue`,
   `not_started`, `paused` and `closed` where they apply.
5. **Projection** — average words per writing day over the last 14 calendar days, walked forward
   over future writing days (starting tomorrow if words were already logged today).
6. **Streak** — consecutive days on which the words _written_ across all projects reach the
   writer's streak minimum. Days off are skipped; today being unfinished never breaks a streak,
   it only marks it "at risk". Cuts (negative sessions) never cost a streak day.
7. **Milestones** — `reached_on` is the first date the running total (starting words + sessions
   in date order) reached the milestone; recomputed from scratch on every session change, so an
   edit can move or clear it.

## Data flow

```mermaid
flowchart LR
    writer["Writer<br/>(external entity)"]
    p0(("0<br/>Draftpace"))
    writer -- "credentials, projects,<br/>sessions, milestones, days off" --> p0
    p0 -- "today's targets, pace verdicts,<br/>streak, charts, yearly stats" --> writer
    p0 -- "session cookie" --> writer

    classDef ext fill:#fdf6e3,stroke:#a86b12,color:#1f2633
    classDef proc fill:#e4e9f3,stroke:#24365c,color:#1f2633
    class writer ext
    class p0 proc
```

```mermaid
flowchart LR
    writer["Writer<br/>(external entity)"]

    p1(("1<br/>Authenticate"))
    p2(("2<br/>Manage projects<br/>& lifecycle"))
    p3(("3<br/>Log writing<br/>sessions<br/>(starts the draft)"))
    p4(("4<br/>Recalculate<br/>milestones"))
    p5(("5<br/>Manage<br/>days off"))
    p6(("6<br/>Compute pace,<br/>streaks & stats"))

    d1[("D1 users +<br/>auth_sessions")]
    d2[("D2 projects")]
    d3[("D3 writing_sessions")]
    d4[("D4 milestones")]
    d5[("D5 days_off")]

    writer -- "email, password" --> p1
    p1 -- "cookie" --> writer
    p1 <--> d1

    writer -- "project fields,<br/>lifecycle action" --> p2
    p2 <--> d2

    writer -- "words or new total,<br/>date, note" --> p3
    p3 -- "session rows" --> d3
    p3 --> p4
    d3 -- "ordered sessions" --> p4
    p4 -- "reached_on" --> d4

    writer -- "date or range" --> p5
    p5 --> d5

    d2 --> p6
    d3 -- "daily totals" --> p6
    d5 -- "skipped dates" --> p6
    d1 -- "time zone,<br/>streak minimum" --> p6
    d4 --> p6
    p6 -- "today's target, verdict,<br/>projection, streak, heatmap" --> writer

    classDef ext fill:#fdf6e3,stroke:#a86b12,color:#1f2633
    classDef proc fill:#e4e9f3,stroke:#24365c,color:#1f2633
    classDef store fill:#ffffff,stroke:#6b6558,color:#1f2633
    class writer ext
    class p1,p2,p3,p4,p5,p6 proc
    class d1,d2,d3,d4,d5 store
```

The schema, constraints and indexes are described in [DATABASE.md](DATABASE.md).

## Cross-cutting concerns

| Concern           | Approach                                                                                                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication    | Opaque token in an httpOnly, `SameSite=Lax` cookie; SHA-256 stored server-side ([ADR 0003](adr/0003-database-sessions-in-an-httponly-cookie.md)).                      |
| Authorisation     | Every query is scoped by the signed-in writer; another writer's ids answer 404 (no existence leak).                                                                    |
| Validation        | class-validator DTOs (unknown fields rejected), cross-field rules in services, CHECK constraints in the database; the web forms mirror the rules for instant feedback. |
| Errors            | NestJS JSON errors `{ statusCode, error, message }`; constraint violations map to 400/409; unexpected errors are logged and returned as a generic 500.                 |
| Concurrency       | Session writes lock the project row (`FOR UPDATE`) inside a transaction.                                                                                               |
| Time              | Calendar dates as `date` columns returned as strings; "today" from `Intl` in the writer's zone; no server-local time.                                                  |
| Security headers  | helmet on the API; nginx adds `nosniff`, `DENY` framing and a referrer policy.                                                                                         |
| Rate limiting     | `@nestjs/throttler` on register/login (`AUTH_RATE_LIMIT` per minute per IP).                                                                                           |
| API documentation | Swagger UI at `/api/docs`, JSON at `/api/docs/openapi.json`, committed as [`openapi.yaml`](openapi.yaml) and checked in CI.                                            |
| Accessibility     | Labelled controls, `role=alert/status` messages, `aria-pressed` toggles, progress bars with values, chart summaries, reduced-motion support.                           |

## Deployment

```mermaid
flowchart LR
    browser["Browser<br/>(desktop or phone)"]
    subgraph host["Docker host — docker compose"]
        direction LR
        subgraph webc["web container<br/>nginx:1.29-alpine"]
            nginx["nginx :80<br/>static React build<br/>/api/* → api:3000"]
        end
        subgraph apic["api container<br/>node:22-alpine"]
            entry["entrypoint:<br/>migrate → seed (SEED_DEMO) → start"]
            nest["NestJS :3000"]
        end
        subgraph dbc["db container<br/>postgres:16-alpine"]
            pg[("PostgreSQL :5432")]
            vol[["volume db-data"]]
        end
    end
    browser -- "HTTP :8080" --> nginx
    nginx -- "HTTP :3000" --> nest
    entry --> nest
    nest -- "TCP :5432" --> pg
    pg --- vol
```

The API container's entrypoint applies pending migrations, reseeds the demo accounts when
`SEED_DEMO=true`, then starts Node. For a real deployment set `SEED_DEMO=false`,
`COOKIE_SECURE=true` behind HTTPS, a strong database password and a backup schedule for the
`db-data` volume.

## Known limitations

- No password reset or email verification (there is no email service).
- One writer per account: no sharing or writing groups yet.
- Word counts are logged by hand; there is no integration with editors or documents.
- The dashboard aggregates the writer's whole history on each request (fine for years of
  sessions; see ADR 0004 for the next step).
- The web types are maintained by hand next to the OpenAPI document.
- The Docker images were not built in the environment this release was prepared in (no Docker
  daemon); CI builds them and starts the compose stack on every push.
