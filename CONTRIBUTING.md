# Contributing to Draftpace

Thanks for helping. This guide covers the workflow; the [architecture](docs/ARCHITECTURE.md) and
[how-to guides](docs/HOW-TO.md) explain the code.

## Ground rules

- Be kind and assume good intent — see the [code of conduct](CODE_OF_CONDUCT.md).
- Open an issue before large changes so we can agree on the approach.
- Security problems go through [SECURITY.md](SECURITY.md), never a public issue.

## Set up

Follow the [local quick start](README.md#locally): Node 22.12+, PostgreSQL 16, `npm install`,
copy `apps/api/.env.example` to `apps/api/.env`, `npm run db:migrate`, `npm run db:seed`,
`npm run dev`.

## Making a change

1. Branch from `main`: `git switch -c feat/sprint-timer`.
2. Keep business rules in `apps/api/src/domain/` as pure functions with unit tests; controllers
   stay thin and services do ownership checks and transactions.
3. Changing an entity? Generate and commit a migration
   (`npm run db:migration:generate --workspace apps/api -- Name`) and register it in
   `migrations/index.ts`.
4. Changing an endpoint or DTO? Run `npm run openapi:export` and commit `docs/openapi.yaml`.
5. Update the docs that describe what you changed, and add a line under **Unreleased** in
   [CHANGELOG.md](CHANGELOG.md).
6. If the change is a decision others will wonder about, add an ADR in `docs/adr/`.

## Checks

Run these before pushing; CI runs the same ones:

```bash
npm run lint
npm run format:check      # npm run format to fix
npm run typecheck
npm test
npm run build && npm run db:seed && npm run test:e2e   # for UI or API contract changes
```

## Commit messages

We use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```text
feat(api): add sprint sessions with a timer
fix(web): keep the quick-log field focused after an error
docs(adr): record why streaks ignore revision cuts
```

Common types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`. Scopes in
use: `api`, `web`, `db`, `domain`, `auth`, `e2e`, `deps`, `adr`. Mark breaking changes with `!`
(`feat(api)!: …`) and explain them in the body.

## Pull requests

- Fill in the template: what, why, how it was tested, screenshots for UI changes (desktop and
  mobile).
- Keep PRs focused; several small ones beat one large one.
- A maintainer reviews within a few days. Squash-merge keeps `main` linear.

## Style

Prettier formats everything (100 columns, single quotes). ESLint enforces the rest. Prefer clear
names over comments; comment the _why_ when a rule is not obvious (time zones, locking, pace).
