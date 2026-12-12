# Architecture

The system is split so each part can run and fail independently. The website never keeps trades alive.

```
Browser / PWA ──► Web app (Next.js) ──► PostgreSQL
                       │                    ▲
                       │ commands/config    │ state, logs
                       ▼                    │
              Trading control service ◄─────┘          (Stage 2)
                       │
        ┌──────────────┴──────────────┐
        ▼                             ▼
  Per-subscriber MT5 terminal   Risk manager (account-wide)
  (isolated, Windows-capable    daily limits, kill switches
   host; supervised, restarts)
```

| Component | Where | Stage |
|---|---|---|
| Web app, auth, profiles | `src/app`, `src/lib` | 1 (done) |
| Database + migrations | `src/db/schema.ts`, `drizzle/` | 1 (done; tables for later stages included) |
| Subscription and payment services | — | 3 |
| Referral and commission system | — | 4 |
| MT5 execution infrastructure | separate service | 2 |
| Strategy engines (Swing, Scalping) | separate worker | 2 |
| Risk-management service | separate worker | 2 |
| Notifications, admin, monitoring | — | 5–6 |

## Key design decisions

- **Money** is stored as integer minor units. Subscription revenue, affiliate commissions and trading deposits are separate payment categories and are never merged.
- **Broker credentials** are stored only as AES-256-GCM ciphertext. Withdrawal passwords are never requested.
- **Sessions**: the database stores only a hash of the session token.
- **Developer cap**: five rows in `developer_slots`, claimed under a row lock, plus a CHECK constraint on the slot number.
- **ORM**: Drizzle (plain SQL migrations, no native engine download). Prisma was the first choice but its engine host was unreachable from the build environment.
- **Trading runs outside the website.** MT5 is a Windows desktop program; it needs a supported host (Windows VPS or a Wine-based setup) per subscriber or per small group, with its own supervisor. This is a cost and capacity decision to make before selling the service — see the Stage 1 report.
