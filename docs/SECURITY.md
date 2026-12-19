# Security, backups and recovery

## Implemented in Stage 1

| Control | Detail |
|---|---|
| Passwords | Argon2id; 10+ characters; never logged or returned |
| Sessions | 256-bit random token in HttpOnly, SameSite=Lax, Secure (production) cookie; DB stores SHA-256 hash only; suspended users lose access immediately |
| Tokens | Email verification and reset tokens are single-use, expire (24 h / 1 h), stored hashed; reset signs out every session |
| Enumeration | Same message and similar timing for unknown user vs wrong password; reset request always answers the same |
| Rate limiting | Login (per IP and per account), sign-up, reset, resend; Postgres-backed |
| Input validation | Zod schemas on the server for every form |
| Uploads | Size cap (2 MB), type determined by magic bytes (never the filename/MIME the client sends), random file names, served with `nosniff` and a locked-down CSP |
| Headers | HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy |
| Secrets | Only from environment; none in the repository |
| Credential encryption | AES-256-GCM helper with tamper detection (applied to MT5 credentials in Stage 2) |
| Audit log | Registration, login, password changes/resets and account deletion recorded |
| Privacy | Data export (no hashes/credentials); deletion with anonymisation where payment records must be kept |

## Not yet implemented (planned stage)

- Malware scanning of uploads (hook point is marked in `src/lib/uploads.ts`; integrate ClamAV before accepting profit screenshots, Stage 5)
- CSRF: Next.js server actions enforce same-origin; add explicit tokens for any new non-action POST endpoints
- Fine-grained developer permissions for scoped workflows (future stage); current `/admin` routes and admin server actions are owner-only, with owner-facing audit activity views implemented.
- Two-factor authentication (recommended before enabling real-money trading)
- Payment webhook signature verification (Stage 3)

## Backups and recovery

- Enable automated daily PostgreSQL backups with point-in-time recovery if the host supports it; keep at least 14 days.
- Encrypt backups and store them in a different account/region from the database.
- Back up `UPLOAD_DIR` with the database.
- Keep `CREDENTIAL_ENCRYPTION_KEY` in a separate secret store: losing it makes stored broker credentials unrecoverable, and a leak of key plus database exposes them.
- **Test restores** quarterly into a scratch database and run `npm run db:migrate` to confirm the schema is current.
- Recovery order: database → secrets → web app → (Stage 2) trading services. Trading services must reconcile open positions from MT5 on start-up before opening anything.
