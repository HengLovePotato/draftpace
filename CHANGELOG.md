# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/), and the project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-19

### Added

- Accounts: register, sign in, sign out, change password (signs out other browsers), profile
  settings for name, time zone and streak minimum; Argon2id hashing, database-backed sessions in
  an httpOnly cookie, rate-limited sign-in.
- Projects with word target, words already written, start date, deadline, weekday writing plan
  and notes; lifecycle Planning → Drafting → Revising → Complete with Pause/Resume, Abandon/Revive
  and Reopen.
- Writing sessions logged as words added or as a new running total, with minutes and notes;
  negative sessions for revision cuts; editing and deleting.
- Pace planner: adaptive daily target fixed at the start of the day, ahead/on-track/behind
  verdict against a plan line over writing days, 14-day projection, burn-up chart.
- Milestones with optional due dates; reach dates recalculated whenever sessions change.
- Days off (single days or ranges) that every project's pace skips and that never break a streak.
- Today dashboard with per-project quick logging, cross-project streak and the last seven days.
- Yearly stats: heatmap, monthly totals, best day, longest streak, words per project.
- REST API with OpenAPI 3 document (`docs/openapi.yaml`) and Swagger UI.
- Demo seed with two writers; Docker Compose stack (db + api + web).
- Tests: API unit and integration (PostgreSQL), web component tests, Playwright journeys on
  desktop and mobile; GitHub Actions CI and Dependabot.
- Documentation: architecture (C4, sequences, lifecycle, data flow), database, API, tutorial,
  how-to guides and four ADRs.

[Unreleased]: https://github.com/HengLovePotato/draftpace/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/HengLovePotato/draftpace/releases/tag/v0.1.0
