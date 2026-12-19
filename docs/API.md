# REST API

Base path `/api`. JSON in and out. The full contract is the OpenAPI 3 document
[`openapi.yaml`](openapi.yaml), generated from the NestJS controllers and DTOs with
`npm run openapi:export` (CI fails if it is out of date). A running API also serves Swagger UI at
<http://localhost:3000/api/docs> and the JSON at `/api/docs/openapi.json`.

## Authentication

`POST /api/auth/register` or `POST /api/auth/login` sets an httpOnly cookie named `dp_session`.
Send it back on every request (browsers do this automatically; with curl use a cookie jar). All
endpoints except `health`, `auth/register`, `auth/login` and `auth/session` require it and answer
**401** without it. Sessions last `SESSION_TTL_DAYS` (30 by default).

Register and login are rate-limited per IP to `AUTH_RATE_LIMIT` requests a minute (**429**).

## Conventions

- Dates are calendar dates, `YYYY-MM-DD`, in the writer's time zone. Timestamps are ISO 8601 UTC.
- Ids are UUIDs; a malformed id answers **400**.
- Another writer's resources answer **404**, exactly like missing ones.
- Unknown body fields are rejected (**400**), not ignored.
- Errors use one shape:

  ```json
  { "statusCode": 400, "error": "Bad Request", "message": ["targetWords must not be less than 1"] }
  ```

  `message` is a string or a list of strings.

| Status | When                                                                                       |
| ------ | ------------------------------------------------------------------------------------------ |
| 400    | Validation failed (field rules or cross-field rules such as deadline before start)         |
| 401    | Not signed in, session expired, wrong credentials                                          |
| 404    | Not found or not yours                                                                     |
| 409    | Duplicate email or milestone; lifecycle action not allowed; logging on an inactive project |
| 429    | Too many sign-in attempts                                                                  |

## Endpoints

| Method | Path                                    | Purpose                                                                                                                    |
| ------ | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/health`                               | Liveness + database check (public)                                                                                         |
| POST   | `/auth/register`                        | Create an account and sign in                                                                                              |
| POST   | `/auth/login`                           | Sign in                                                                                                                    |
| POST   | `/auth/logout`                          | Sign out this browser                                                                                                      |
| GET    | `/auth/session`                         | `{ user }` or `{ user: null }` without an error (public)                                                                   |
| GET    | `/auth/me`                              | The signed-in writer                                                                                                       |
| PATCH  | `/auth/me`                              | Update display name, time zone, streak minimum                                                                             |
| POST   | `/auth/password`                        | Change password; signs out other browsers                                                                                  |
| GET    | `/projects?status=active\|all\|PAUSED…` | Projects with today's pace, nearest deadline first                                                                         |
| POST   | `/projects`                             | Create a project (PLANNING)                                                                                                |
| GET    | `/projects/{id}`                        | Project with pace, burn-up chart and milestones                                                                            |
| PATCH  | `/projects/{id}`                        | Update fields                                                                                                              |
| DELETE | `/projects/{id}`                        | Delete with sessions and milestones                                                                                        |
| POST   | `/projects/{id}/transitions`            | `{ "action": "start" \| "revise" \| "redraft" \| "complete" \| "pause" \| "resume" \| "abandon" \| "reopen" \| "revive" }` |
| GET    | `/projects/{id}/sessions?limit=`        | Sessions, newest first (default 100, max 500)                                                                              |
| POST   | `/projects/{id}/sessions`               | Log words: `words` (added) **or** `totalWords` (new running total)                                                         |
| PATCH  | `/sessions/{id}`                        | Correct date, words, minutes or note                                                                                       |
| DELETE | `/sessions/{id}`                        | Delete a session                                                                                                           |
| GET    | `/projects/{id}/milestones`             | Milestones, smallest word count first                                                                                      |
| POST   | `/projects/{id}/milestones`             | Add a milestone                                                                                                            |
| PATCH  | `/milestones/{id}`                      | Update a milestone                                                                                                         |
| DELETE | `/milestones/{id}`                      | Delete a milestone                                                                                                         |
| GET    | `/days-off?from=&to=`                   | Days off                                                                                                                   |
| POST   | `/days-off`                             | Add a day or a range (`until`, at most 60 days); existing dates are kept                                                   |
| DELETE | `/days-off/{id}`                        | Remove a day off                                                                                                           |
| GET    | `/dashboard`                            | Today: targets, streak, last seven days, active projects                                                                   |
| GET    | `/stats?year=`                          | Year totals, heatmap days, months, per-project words                                                                       |

## The pace object

Every project response carries a `pace` object computed for "today" in the writer's zone. The
rules are explained in [ARCHITECTURE.md → Pace rules](ARCHITECTURE.md#pace-rules).

```json
{
  "totalWords": 42210,
  "remainingWords": 47790,
  "percentComplete": 46,
  "writtenToday": 420,
  "totalWritingDays": 100,
  "writingDaysLeft": 63,
  "isWritingDayToday": true,
  "plannedDailyWords": 780,
  "dailyTarget": 766,
  "todayTarget": 766,
  "todayRemaining": 346,
  "plannedByYesterday": 40860,
  "wordsAheadOfPlan": 1350,
  "averageDailyWords": 997,
  "projectedFinish": "2027-02-16",
  "status": "ahead"
}
```

## Examples

```bash
API=http://localhost:3000/api
JAR=$(mktemp)

# Sign in as the demo writer
curl -s -c $JAR -H 'Content-Type: application/json' \
  -d '{"email":"demo@draftpace.app","password":"draftpace-demo"}' $API/auth/login

# Create a project: 50,000 words by the end of February, weekdays only (Mon–Fri = 31)
curl -s -b $JAR -H 'Content-Type: application/json' \
  -d '{"title":"Night Train","targetWords":50000,"deadline":"2027-02-28","writingDays":31}' \
  $API/projects

# Log today's words, or send the document's new total instead
curl -s -b $JAR -H 'Content-Type: application/json' -d '{"words":850,"minutes":40}' \
  $API/projects/<project-id>/sessions
curl -s -b $JAR -H 'Content-Type: application/json' -d '{"totalWords":24350}' \
  $API/projects/<project-id>/sessions

# Pause it (409 if the current status does not allow pausing)
curl -s -b $JAR -H 'Content-Type: application/json' -d '{"action":"pause"}' \
  $API/projects/<project-id>/transitions

# A week off over the holidays
curl -s -b $JAR -H 'Content-Type: application/json' \
  -d '{"date":"2026-12-24","until":"2026-12-31","reason":"Holidays"}' $API/days-off

# Today at a glance
curl -s -b $JAR $API/dashboard
```

The pace example is "The Salt Road" from the demo data on the day it was seeded; the numbers
move with today's date.
