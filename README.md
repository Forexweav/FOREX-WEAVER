# Forex Weaver

Responsive, installable (PWA) web platform for automated Smart Money Concepts trading on subscribers' own Deriv MT5 accounts.

## Status

| Stage | Scope | State |
|---|---|---|
| 1 | Foundation: responsive PWA, registration/login, profiles, database, authentication | **Implemented and tested** |
| — | Database schema for Stages 2–6 | **Implemented** (tables + migrations only; no features on top yet) |
| 2 | MT5 connection, cloud execution, trading engines, SMC strategy, lot sizing, loss protection | **In progress, demo-only and signal-only.** M3 (safety locks, worker channel) done on branch `stage-2/m3-platform-backend`; see `docs/STAGE-2-DESIGN.md` and `docs/STAGE-2-M3-REPORT.md` |
| 3 | Subscriptions and payments | Not started |
| 4 | Referrals and commissions | Not started |
| 5 | Community, showcase, feedback, help | Not started |
| 6 | Admin panel and monitoring | Not started |
| 7 | Full test and launch | Not started. **Live trading must stay off until all critical tests pass.** |

Nothing in this repository trades, takes payments or touches a broker yet.

## What Stage 1 includes

- Registration, login, logout, secure sessions (random token in an HttpOnly cookie; only its SHA-256 hash is stored)
- Argon2id password hashing; length-based password policy
- Email verification and password recovery (single-use, expiring tokens; reset signs out all sessions)
- Rate limiting on login, sign-up and reset (stored in Postgres, shared across instances)
- Private developer registration link with invite code + email allowlist, hard cap of five accounts including the owner (race-safe)
- Permanent free DEMO access for every account; LIVE access and pricing are not enabled or decided
- Profile (display name, bio, country, avatar with magic-byte image validation)
- Change password, account data export (JSON), account deletion (anonymises accounts that have payment records)
- Defaults for every new user: DEMO mode, engines disabled, daily loss limits **Swing $10 / Scalping $5 / Combined $15**
- Responsive layout (bottom navigation on phones, top navigation on larger screens), dark mode, keyboard and screen-reader friendly forms, PWA manifest + service worker that never caches account pages
- Security headers (HSTS, frame denial, nosniff, referrer and permissions policies)
- AES-256-GCM helper for broker credentials (used from Stage 2)

## Run locally

Requirements: Node 20+, PostgreSQL 14+.

```bash
npm install
cp .env.example .env        # fill in DATABASE_URL, SESSION_SECRET, CREDENTIAL_ENCRYPTION_KEY
npm run db:migrate          # applies ./drizzle migrations
npm run dev
```

With no `SMTP_HOST` set, verification and reset emails are printed to the server console.

Developer registration link: `/register/developer?invite=<DEVELOPER_INVITE_CODE>`. Only emails in `OWNER_EMAIL` / `DEVELOPER_ALLOWLIST` can register through it, and only five accounts can ever be claimed.

## Tests

```bash
npm test
```

24 automated tests run against an in-process Postgres (PGlite) using the real migrations. They cover registration, permanent free DEMO access and defaults, referrals and abuse flags, developer cap, login, rate limiting, suspended accounts, session expiry, email verification, password reset, uploads, export, deletion and credential encryption.

## Documentation

- `docs/ARCHITECTURE.md` — components and boundaries
- `docs/DEPLOYMENT.md` — deployment steps
- `docs/SECURITY.md` — security controls, backups and recovery
- `docs/STAGE-1-REPORT.md` — progress report, known limitations and open questions
