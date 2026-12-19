---
status: accepted
date: 2026-12-19
---

# NestJS API and a React SPA, served from one origin

## Context and problem statement

Draftpace needs a REST API (auth, projects, sessions, pace) and a web UI with several screens.
It should run with one `docker compose up`, be easy to test at each layer, and keep the session
cookie simple and safe. How should the code and the deployables be split?

## Decision drivers

- Clear separation between HTTP, business rules and persistence, so the pace logic is testable
  without a server.
- An API contract that other clients (a future mobile app, scripts) can use, with an OpenAPI
  document generated from the code rather than written by hand.
- No cross-site cookies or CORS configuration in the default setup.
- One repository, one lockfile, one CI pipeline.

## Considered options

1. **NestJS API + React (Vite) SPA in an npm-workspaces monorepo, same origin via a proxy**
2. A full-stack framework (Next.js / React Router framework mode) with route handlers
3. Two separate repositories

## Decision outcome

Chosen option: **1**. `apps/api` is a NestJS 12 application; `apps/web` is a React 19 SPA built
by Vite. In development Vite proxies `/api` to the API; in Docker, nginx serves the build and
proxies `/api` to the `api` container. The browser only ever talks to one origin, so the session
cookie is first-party with `SameSite=Lax` and CORS stays off (it can be enabled with
`CORS_ORIGINS` for other set-ups).

### Consequences

- Good: Nest modules, DTOs, guards and pipes give a conventional layering (controller → service
  → pure domain function → repository) and the Swagger plugin turns DTOs and doc comments into
  `docs/openapi.yaml`.
- Good: the API is usable on its own; the SPA is just one client.
- Good: three containers (db, api, web) map directly onto the C4 container diagram.
- Bad: two build pipelines and two Dockerfiles instead of one.
- Bad: response types are duplicated in `apps/web/src/api/types.ts`; the OpenAPI document is
  the source of truth and a generated client is on the roadmap.
