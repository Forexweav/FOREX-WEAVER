# Stage 1 progress report — Foundation

## Delivered and verified

- Responsive PWA with registration, login, logout, password recovery, email verification, profiles, settings, data export and account deletion.
- Full database schema and migrations for all stages (25 tables).
- Developer-account system capped at five including the owner, with private invite link.
- 24 automated tests (service layer, real migrations) and a 21-check browser run against the production build with real PostgreSQL (register, validation, profile + avatar upload, export, logout/login, session cookie flags, phone and desktop layouts, no horizontal scroll at 375 px, no JS errors).

## Not done in Stage 1 (not claimed)

- No MT5 connection, no trading engines, no payments, no referral tracking pages, no feedback/help/showcase pages, no admin panel. Their tables exist; features do not.
- Not yet tested on real iOS Safari/Firefox/Edge devices; only Chromium was run. Test on real devices before launch.
- Email delivery untested against a real SMTP provider.
- Owner role has no admin screens yet (Stage 6).
- The service worker caches static assets only; offline use shows a notice page.

## Needed from you before the next stages

**Stage 2 — trading (blocking decisions)**
1. **MT5 hosting model.** MT5 is a Windows desktop terminal. Choose: (a) one Windows VPS per subscriber (simplest isolation, highest cost), (b) several isolated Windows sessions/containers per VPS, or (c) Linux + Wine (cheapest, needs reliability testing). I need this plus a budget per subscriber; at $30/month the hosting cost per user must be well below that.
2. **MT5 bridge.** A supported way to control the terminal from a service (the official MetaTrader5 Python package on Windows, or an Expert Advisor + local socket). Confirm you accept the Windows requirement.
3. **Which credential Deriv MT5 users give.** Recommend the trading (master) password only, never the investor-only or withdrawal password; confirm.
4. **Swing strategy rules still undefined** (your spec says not to invent them): exact definition of an Order Block, how "first relevant swing/step inside the Order Block" is identified, what counts as a liquidity sweep and CHoCH, how confluence is scored between Breaker / FVG / Order Block, take-profit rules, spread limits, and maximum number of simultaneous trades.
5. **Scalping strategy rules** — none supplied; the engine will be a disabled, configurable shell until you provide and approve them.
6. **Trading-day timezone default** and the exact daily reset time.
7. A **Deriv demo account** for testing (I cannot create one for you).

**Stage 3 — payments**
- Approved merchant accounts / API credentials for MTN Mobile Money, Airtel Money and a USDT provider; confirm settlement currency and fees. Verify with each provider that your business use (subscriptions, not holding customer funds) is permitted.
- Decide the Deriv funding route for the "trading deposits and withdrawals" section. Forex Weaver must not custody customer money; the dashboard will track and link, not hold balances.
- Whether prices are charged in USD or local currency, and refund policy.

**Stage 4 — referrals**
- The approved affiliate plan: commission percentage, whether it is one-time or recurring, hold period before payout, minimum payout.

**Stage 5**
- Real Telegram and WhatsApp community links and admin contact details (entered in the owner panel; none are invented).
- Help Center content, or approval to draft it for your review.

**Operations**
- Domain name, SMTP provider, hosting for the web app and database.
- Legal review of terms of service, risk disclosure and privacy policy before accepting real subscribers; automated trading and handling of customer broker credentials may need local regulatory advice.

## Decisions made while building (please confirm or change)

- Next.js + PostgreSQL; Drizzle instead of Prisma because Prisma's engine download was blocked in the build environment.
- Password policy: 10+ characters, no forced complexity (current NIST guidance).
- Sessions last 30 days; verification links 24 h; reset links 1 h.
- Referral anti-fraud v1: self-referral blocked by constraint; a third or later sign-up from the same network for one referrer is flagged for review.
- Deleting an account that has payment records anonymises it instead of erasing it, so refunds, disputes and accounting stay possible.
