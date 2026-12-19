# How-to guides

Short recipes for specific tasks. Commands run from the repository root unless stated otherwise.

- [Reset the demo data](#reset-the-demo-data)
- [Keep your own data in Docker](#keep-your-own-data-in-docker)
- [Run the test suites](#run-the-test-suites)
- [Change the database schema](#change-the-database-schema)
- [Add an API endpoint](#add-an-api-endpoint)
- [Deploy behind HTTPS](#deploy-behind-https)
- [Back up and restore](#back-up-and-restore)
- [Use the API from a script](#use-the-api-from-a-script)

## Reset the demo data

```bash
npm run db:seed          # local
docker compose restart api   # Docker (reseeds while SEED_DEMO=true)
```

Only `demo@draftpace.app` and `sam@draftpace.app` are recreated; other accounts are untouched.

## Keep your own data in Docker

Set `SEED_DEMO: 'false'` for the `api` service in `docker-compose.yml`. Data lives in the
`db-data` volume and survives `docker compose down`; `docker compose down -v` deletes it.

## Run the test suites

```bash
npm test                                   # API unit + integration, web component tests
npm run test:unit --workspace apps/api     # pure domain rules only (no database)
npm run test:integration --workspace apps/api
npm test --workspace apps/web
npm run build && npm run db:seed && npm run test:e2e   # Playwright, desktop + mobile
```

Integration tests need PostgreSQL and use `TEST_DATABASE_URL` (default
`postgresql://draftpace:draftpace@localhost:5432/draftpace_test`), which they wipe and migrate.
For Playwright with an already installed Chrome: `PW_CHROMIUM_PATH=/path/to/chrome npm run test:e2e`.

## Change the database schema

1. Edit the entity in `apps/api/src/database/entities.ts` (declare `type` and `name` on every
   column).
2. Make sure your database is migrated: `npm run db:migrate`.
3. Generate: `npm run db:migration:generate --workspace apps/api -- AddSomething`.
4. Review the SQL in the new file, add its class to `migrations/index.ts`, run `npm run db:migrate`.
5. `npm run db:migration:check --workspace apps/api` should now report "in sync".

## Add an API endpoint

1. Put any new rule in `apps/api/src/domain/` as a pure function with a `*.spec.ts` next to it.
2. Add DTO classes in the module's `*.dto.ts` (class-validator decorators; doc comments become
   OpenAPI descriptions).
3. Add the service method: scope every query by the signed-in writer and throw
   `NotFoundException` for anything else.
4. Add the controller method with a doc comment and `@ApiErrors(...)`.
5. Cover it in `apps/api/test/*.int.test.ts`, then run `npm run openapi:export` and commit
   `docs/openapi.yaml`.

## Deploy behind HTTPS

- Terminate TLS in a reverse proxy in front of the `web` container (or replace nginx's config).
- Set `COOKIE_SECURE=true` and `SEED_DEMO=false` on the API, and a strong `POSTGRES_PASSWORD`
  (update `DATABASE_URL` to match).
- Do not publish the database port (`5432`) publicly; remove the `ports:` entry for `db`.
- If the web app is served from a different origin than the API, set `CORS_ORIGINS` to that
  origin — but prefer proxying `/api` so the cookie stays first-party.

## Back up and restore

```bash
docker compose exec db pg_dump -U draftpace -Fc draftpace > draftpace.dump
docker compose exec -T db pg_restore -U draftpace -d draftpace --clean < draftpace.dump
```

## Use the API from a script

See the curl examples in [API.md](API.md#examples). Keep the cookie jar private: it is a live
session until it expires or you sign out.
