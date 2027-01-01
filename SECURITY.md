# Security policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |

## Reporting a vulnerability

Please **do not open a public issue**. Report privately through GitHub's
[private vulnerability reporting](https://github.com/HengLovePotato/draftpace/security/advisories/new)
with:

- what the problem is and its impact,
- steps to reproduce (a request sequence or a failing test is ideal),
- the version or commit you tested.

You can expect an acknowledgement within three working days and a plan within ten. Once a fix is
released we credit reporters who want to be named.

## How Draftpace protects data

- Passwords are hashed with Argon2id (OWASP parameters); unknown emails and wrong passwords get
  the same answer and similar timing.
- Sessions are 256-bit random tokens in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` with
  `COOKIE_SECURE=true`); only their SHA-256 is stored, and changing the password revokes other
  sessions.
- Every query is scoped to the signed-in writer; other writers' ids answer 404.
- Input is validated (unknown fields rejected) and backed by database constraints.
- Sign-in and registration are rate-limited per IP.
- helmet sets security headers on the API; nginx adds framing, sniffing and referrer policies.
- Dependabot watches npm packages, GitHub Actions and Docker base images.

## Deployment checklist

- Serve over HTTPS and set `COOKIE_SECURE=true`.
- Set `SEED_DEMO=false` (the demo accounts have public passwords).
- Use a strong database password and do not expose PostgreSQL to the internet.
- Keep `CORS_ORIGINS` empty unless the web app must live on another origin.
