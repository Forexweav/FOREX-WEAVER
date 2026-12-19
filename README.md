# Forex Weaver

Responsive, installable (PWA) platform for disciplined, risk-controlled trading workflows on a user's own Deriv MT5 DEMO account. The current application branch is being developed in gated milestones.

## Current project status

| Area | Scope | Current state |
|---|---|---|
| Stage 1 — Foundation | Responsive PWA, registration/login, account lifecycle, profiles, database and authentication | **Implemented** |
| Stage 2 — Trading foundation | DEMO MT5 feasibility, worker security, risk controls and strategy workflow | **In progress.** Safety/backend foundations exist, but broker connectivity and order execution are not enabled. |
| Stage 3 — LIVE access and payments | LIVE subscriptions, payment verification, deposits and withdrawals | **Not enabled.** LIVE access terms, pricing and payment providers still require explicit approval. |
| Stage 4 — Referrals | Referral links, attribution, commissions and payouts | **User-facing referral tracking implemented.** Commission eligibility, payment processing and payouts are not active. |
| Stage 5 — Community and support | Feedback, help, announcements and profit screenshot uploads | **Core user-facing pages implemented.** Uploaded screenshots are user-submitted and are not independently verified. |
| Stage 6 — Administration | Account management, feedback moderation, announcements, operations and risk visibility | **Core owner dashboard and read-only monitoring implemented.** No live trading or money movement controls are enabled. |
| Stage 7 — Verification and launch | Full regression, security review, deployment and launch readiness | **Ongoing.** CI and dependency audits run on feature-branch commits. No production launch is implied. |

### Operating safeguards

- **DEMO access is free for every user.** No monthly subscription gate applies to DEMO.
- LIVE access, pricing and payment collection remain disabled until separately approved.
- New accounts default to DEMO mode, with trading engines disabled.
- Approved daily loss ceilings are Swing **$10**, Scalping **$5**, and Combined **$15**. The combined ceiling has priority.
- Scalping remains disabled until its exact strategy rules are supplied and approved.
- The user's Swing SMC rules and all unresolved strategy parameters must be approved before signal generation or execution is enabled.
- No VPS, paid hosting, paid data provider or payment provider may be purchased or activated without cost disclosure and explicit approval.
- No broker credentials should be requested or connected as part of the current dashboard-only work.

**Current limitation:** The application does not place trades, connect to a broker, collect payments, or transfer funds. Dashboard preferences and risk displays do not activate trading.

## Implemented application areas

### Accounts and security
- Registration, login, logout and secure sessions (random token in an HttpOnly cookie; only its SHA-256 hash is stored).
- Argon2id password hashing, email verification and password recovery.
- Shared database-backed rate limiting for authentication flows.
- Five fixed developer slots including the owner, with owner-generated, slot-specific, single-use invitation links that expire after 7 days and can optionally be bound to an email address.
- Profile editing, profile picture upload, password change, account data export and account deletion.
- Accounts with payment history are anonymised rather than erased, preserving required financial records.
- Security headers, dark mode, responsive navigation and a PWA service worker that does not cache account pages.

### User workspace
- Dashboard with permanent-free DEMO status, risk-limit summary, notifications and platform announcements.
- Trading preference forms for fixed lot size and personal daily loss/profit preferences. Saving preferences never enables an engine.
- Personal activity view for recorded signals and trade-log entries; these are not broker reconciliation.
- Notification centre, announcements, feedback submission and help centre.
- Referral link and referred-user tracking. Commission records are informational; no earnings are promised.
- Private profit screenshot uploads with user-scoped image access and upload validation.

### Owner administration
- User directory and account access management.
- Feedback moderation and announcement publishing.
- Support contact settings.
- Read-only operations and risk/safety views for platform records, worker telemetry, engine locks and risk events.
- Five-slot developer access manager with one-time, expiring invitation links.

## Run locally

Requirements: Node 20+, PostgreSQL 14+.

```bash
npm install
cp .env.example .env        # fill in DATABASE_URL, SESSION_SECRET, CREDENTIAL_ENCRYPTION_KEY
npm run db:migrate          # applies ./drizzle migrations
npm run dev
```

With no `SMTP_HOST` set, verification and reset emails are printed to the server console.

Developer invitations are generated from the owner dashboard under **Developer slots 1–5**. Each invitation is tied to one available slot, is single-use, expires after 7 days, and can optionally be restricted to a specific email. The raw token is shown only when generated; only its hash is stored.

## Tests and CI

Run the project test suite with:

```bash
npm test
```

The feature branch uses GitHub Actions for CI and dependency security auditing. Check the Actions results for the exact commit being reviewed; a previous successful run does not prove that a newer commit passed.

## Documentation

- `docs/ARCHITECTURE.md` — components and boundaries
- `docs/DEPLOYMENT.md` — deployment steps
- `docs/SECURITY.md` — security controls, backups and recovery
- `docs/STAGE-1-REPORT.md` — foundation milestone report and known limitations
- `docs/STAGE-2-DESIGN.md` — approved DEMO-only trading architecture and open decisions
- `docs/STAGE-2-M3-REPORT.md` — worker-channel and safety-backend milestone report, where present on the checked-out branch

## Branch and release policy

Feature work is committed to `feature/forex-weaver-platform`. The `main` branch is not changed by this work, and no production deployment or paid service activation is authorised by a feature-branch commit.
