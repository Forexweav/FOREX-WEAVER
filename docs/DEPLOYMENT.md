# Deployment (web app and database)

1. **PostgreSQL 14+**, with automated backups (see `SECURITY.md`). Create a database and a dedicated user.
2. **Environment**: copy `.env.example`; generate secrets with `openssl rand -hex 32` for `SESSION_SECRET` and `CREDENTIAL_ENCRYPTION_KEY`. Keep them in your host's secret manager. Never commit `.env`.
3. **Build and migrate**
   ```bash
   npm ci
   npm run build
   npm run db:migrate
   npm start          # listens on :3000
   ```
4. **HTTPS**: terminate TLS at a reverse proxy (Caddy, nginx, or your platform). The app sends HSTS. The proxy must set `X-Forwarded-For` / `X-Real-IP`; the app trusts those for rate limiting, so do not expose the app port directly to the internet.
5. **Uploads**: `UPLOAD_DIR` must be on persistent storage and included in backups.
6. **Email**: configure SMTP. Without it, emails only print to the log.
7. **Developer registration**: sign in as the owner and open `/admin`. Generate an invitation from one of the five fixed developer slots. Each link is single-use, expires after 7 days, and may be bound to an email address. Share the raw link privately; generating a replacement invalidates the previous link. Only the token hash is stored.
8. **Health**: monitor `GET /login` (200) and database connectivity until a dedicated health endpoint is added in Stage 6.

The MT5 execution infrastructure is deployed separately (Stage 2) and is not part of this procedure.
