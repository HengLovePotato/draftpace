---
status: accepted
date: 2026-12-19
---

# Database sessions in an httpOnly cookie, passwords with Argon2id

## Context and problem statement

Writers sign in with email and password from a browser. The API must know who is calling on
every request, support sign-out (including "sign out other browsers" after a password change)
and never expose credentials to JavaScript.

## Decision drivers

- Revocable sessions: signing out must take effect immediately.
- Nothing secret in `localStorage` or readable by scripts.
- Industry-standard password hashing.
- Simple to test with supertest.

## Considered options

1. **Opaque random token in an httpOnly cookie, SHA-256 of it stored in `auth_sessions`**
2. Stateless JWT access + refresh tokens
3. Delegate to an identity provider

## Decision outcome

Chosen option: **1**. On login/register the API creates 32 random bytes, sends them as the
`dp_session` cookie (`HttpOnly`, `SameSite=Lax`, `Secure` when `COOKIE_SECURE=true`, expiry from
`SESSION_TTL_DAYS`) and stores only their SHA-256 hash. A global `AuthGuard` resolves the cookie
on every request; routes opt out with `@Public()`. Passwords are hashed with Argon2id (19 MiB,
2 iterations, 1 lane — the OWASP baseline) via `@node-rs/argon2`. Unknown emails are verified
against a dummy hash so both failure paths take similar time and return the same message. Auth
routes are rate-limited per IP (`AUTH_RATE_LIMIT` per minute).

### Consequences

- Good: logout and "sign out everywhere else" are a `DELETE`; a stolen database does not reveal
  usable tokens.
- Good: the SPA never touches the token; `GET /api/auth/session` tells it who is signed in.
- Bad: one indexed lookup per request (cheap at this scale; cacheable later).
- Bad: CSRF protection relies on `SameSite=Lax` plus JSON-only endpoints. A CSRF token is on the
  roadmap for deployments that must support very old browsers.
