# Stage 2 · Milestone M3 report — Platform backend and safety locks

**Branch:** `stage-2/m3-platform-backend` (not merged into `main`). **Demo-only. Signal-only. No orders, no real accounts, no payments, no purchases.**

## What was built

| Area | Delivered |
|---|---|
| Database (additive) | 8 new tables: `worker_hosts`, `worker_nonces`, `terminal_assignments`, `worker_heartbeats`, `kill_switches`, `rule_set_versions`, `signals`, `trading_events`. Migrations `0002`, `0003`. No existing table was altered except for safety CHECK constraints. |
| Demo-only locks | (1) `ORDER_PLACEMENT_SUPPORTED`, `REAL_TRADING_SUPPORTED`, `SCALPING_SUPPORTED` are **code constants = false**; environment variables cannot change them. (2) `checkDemoAccount` fails closed: exact allowlisted server **and** terminal-reported demo mode. (3) `mayPlaceOrder()` is the single order choke point and always refuses. (4) Database CHECKs: `mt5_accounts.mode = 'demo'`; risk settings cannot be REAL or carry a real-mode confirmation. |
| Scalping disabled | DB CHECKs: scalping `enabled` must be false; a scalping rule set can never be `approved`; scalping signals rejected. |
| Rule approval | A rule set can be `approved` only with an approver and a timestamp recorded (DB CHECK). Nothing is pre-approved; **no strategy definition has been adopted.** |
| Subscription expiry | `tradingEntitlement()` decides new entries only; it returns `closeExistingPositions: false` for every state. |
| Kill switches | Global / host / user / engine scopes, set and clear with audit entries; failing to read them counts as blocked. |
| Worker channel | Signed requests (HMAC-SHA256 over timestamp, nonce, method, path, body hash), 5-minute window, single-use nonces, disabled-host refusal. Host secret shown once, stored only as AES-256-GCM ciphertext. Endpoints: `POST /api/worker/heartbeat`, `GET /api/worker/control`. Control responses contain **no credentials**. Hosts only see and report their own assigned accounts. |
| Owner tool | `npm run worker:create-host -- "<name>"` |

## Evidence

| Check | Result |
|---|---|
| Stage 1 tests (24) + new M3 tests (28) | **52 / 52 pass**; each lock test asserts the *named* constraint is what rejected the write |
| TypeScript, production build | clean |
| Stage 1 browser regression on real PostgreSQL (21 checks, 375 px and desktop) | **21 / 21 pass** |
| New migrations applied to a database that already held a Stage 1 user | applied; user, its 2 engine rows and trial intact |
| Signed worker endpoints over real HTTP (valid call, replay, wrong secret, old timestamp, unknown host, forged signature, no headers, malformed body) | **12 / 12 pass** |

Stage 1 files touched: `src/db/schema.ts` (new tables appended) and `package.json` (one script). No Stage 1 behaviour changed.

## Not done, on purpose

- No strategy detectors (they would encode definitions you have not approved) and no broker adapter (needs the Windows test).
- No credential delivery to workers, no connection page, no engine UI (M4).
- No admin screen for kill switches; today they are set by code or a script. The owner UI is Stage 6.
- The "swing enabled" flag exists but nothing reads it yet.
- `tradingEntitlement()` is tested but not yet wired to anything, because nothing trades.

## Open items and risks

1. **`Deriv-Demo` is an unverified default** for the demo server allowlist. M1 on your laptop must confirm the real server name(s) and the field that reports demo/real.
2. Worker secrets are recoverable by anyone holding **both** the database and `CREDENTIAL_ENCRYPTION_KEY`. Acceptable for demo; before any real money, add per-host public-key encryption and smaller hosts (already in the design).
3. The control endpoint is a poll: workers must treat a failed or missing response as "do not open trades". That behaviour belongs to the worker (M6) and will be fault-tested there.
4. Request signing relies on HTTPS for confidentiality; run only behind TLS.

## Next milestones (waiting for your approval)

Windows-free: **M5** risk manager (daily P/L method, lot validation, limits, timezone day boundary) — needs your confirmation of the daily-P/L method in the design doc, section 7. **M2** strategy library — blocked on your answers to design section 11 (items 4–8, 11).
Needs Windows: **M1** read-only test, then M4, M6.
