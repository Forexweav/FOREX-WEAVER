# Stage 2 design — Demo-only Deriv MT5 integration (for approval)

**Status: proposal. No Stage 2 code has been written.** Nothing here changes Stage 1. Every strategy definition in section 6 is a *proposal* for your approval, not a rule you have given me.

Date: 2026-12-12 · Scope: demo accounts only · Real-money trading and payment collection stay off.

---

## 1. Your nine conditions and how each is enforced

| # | Your condition | How it will be enforced |
|---|---|---|
| 1 | Preserve Stage 1 | Additive migrations only (new tables / new nullable columns). The 24 automated tests and the 21-step browser test are a **regression gate** that must pass before every merge. New features sit behind flags that default to off. |
| 2 | No paid hosting without costs first | Section 5. Nothing is rented until you approve a named plan. Milestones M1–M2 can be done at $0. |
| 3 | Demo-only design, Windows needs, security, costs | Sections 2–5. |
| 4 | Preserve your Swing SMC strategy | Section 6 implements your six steps in your order, with no steps added or removed. |
| 5 | Don't invent rules or take-profit | Section 6 marks every definition as *proposed*; **take-profit is left undefined** and the engine cannot place orders until you approve one (signal-only mode until then). |
| 6 | Scalping disabled | The engine row exists but cannot be enabled: blocked in the database write path, the API and the worker. UI shows "Awaiting strategy rules". |
| 7 | Default loss limits | Swing $10 / Scalping $5 / Combined $15 are already the defaults in Stage 1; Stage 2 reads them and adds a test that fails if they change. |
| 8 | No real money, no payments | Four independent demo-only locks (section 2.4). No payment routes or provider code are added in Stage 2. |
| 9 | Plan and test requirements first | Sections 9 and 10. Nothing is built until you approve. |

---

## 2. Integration design

### 2.1 What I found (and what I could not confirm)

- The official `MetaTrader5` Python package is published on PyPI [with Windows wheels only](https://pypi.org/project/MetaTrader5/) (win32 / win_amd64). It drives a **locally installed MT5 terminal**, so a Windows host is required. The page does not show a release date and tags the wheels for an old Python (cp37); **compatibility with a current Python must be verified in the first spike (M1)**.
- A Linux route exists: [`mt5linux`](https://pypi.org/project/mt5linux/) runs MT5 under Wine and bridges to it. It has one maintainer, went quiet from 2022 to February 2026, bundles a prebuilt `mt5server.exe` with no provenance metadata, and PyPI notes it does not audit packages. **I do not recommend it for anything that will hold subscribers' broker logins.** It could be revisited later for demo experiments only.
- [Deriv's MT5 demo account](https://deriv.com/trading-platforms/mt5/mt5-demo-account) needs no deposit, uses a virtual balance and does not expire. The page lists forex, synthetic indices, stock indices and commodities; it does **not** name Gold or US30 specifically — I will confirm the exact symbol names in M1.
- [Deriv says MT5 supports Expert Advisors](https://deriv.com/partners/academy/articles/promote-deriv-mt5-expert-advisors) and that synthetic indices trade 24/7. I found nothing on whether Deriv's terms restrict running a *third-party service* that logs in to customers' accounts on their behalf. **Please ask Deriv in writing before any real-money phase.** For demo-only work this is lower risk, but I would still ask.

### 2.2 Options compared

| Option | How | Verdict |
|---|---|---|
| **A. Windows host + official Python package (recommended)** | Per-subscriber MT5 terminal (portable install) controlled by a small Python worker. Strategy logic is a pure library tested on Linux. | Official API, easiest to test and debug, strategy code is separate from broker code. Costs a Windows VPS. |
| B. MQL5 Expert Advisor inside the terminal | Strategy written in MQL5, running in each terminal, configured via web requests. | Lightweight and runs even if our worker dies, but MQL5 is harder to unit-test, harder to change safely, and SMC logic across four timeframes in MQL5 is slower to get right. Keep as a later hardening option. |
| C. Linux + Wine (`mt5linux`) | See 2.1 | Saves little, adds trust and reliability risk. Rejected for the money path. |

### 2.3 Architecture

```
Phone / laptop ─► Web app (Stage 1) ─► PostgreSQL
                      ▲   │
        status, logs  │   │ settings, kill switches, assignments
                      │   ▼
              Worker API (new, HTTPS, authenticated per host)
                      ▲
                      │ outbound HTTPS only (the Windows host opens no inbound ports to the internet)
        ┌─────────────┴─────────────────────────────┐
        │ Windows host                              │
        │  Supervisor ─► Worker 1 ─► MT5 terminal 1 │  one portable terminal + one worker
        │             ─► Worker 2 ─► MT5 terminal 2 │  per subscriber account
        │  Strategy library (pure Python)           │
        │  Risk manager (shared by both engines)    │
        └───────────────────────────────────────────┘
```

Key points:

- **The strategy library knows nothing about MT5.** It takes candles in and returns setups / decisions. That is what makes it testable on Linux with hand-made and historical data, and it is the part that must be right.
- **A thin MT5 adapter** (the only code that touches the broker) sits behind an interface, so the same engine can run against a **fake broker** in tests.
- **Stops are always set on the broker side** (SL on every order). If the worker, host or website goes down, protection remains in the broker's system. The worker only *adds* management.
- **The worker fails closed:** if it cannot reach the platform API, a kill switch is set, or its data is stale, it stops opening trades and keeps managing existing ones.
- **No duplicate orders:** every setup gets a deterministic ID; before placing any order the worker reconciles against open positions and pending orders (including after restarts). Positions carry a magic number identifying engine and setup.

### 2.4 Demo-only: four independent locks

1. **Platform flag** `REAL_TRADING_ENABLED=false` — there is no UI or API path to set an account to REAL.
2. **Account check at connect time**: after login the worker reads the terminal's account trade mode and **refuses anything that is not a demo account** (to be verified in M1). The server name must also match an allowlist of Deriv demo servers.
3. **Order gate**: the adapter re-checks "demo" immediately before every order, not just at connect.
4. **Database constraint**: `mt5_accounts.mode` accepts only `demo` while the flag is off.

Any lock failing blocks trading. Each has its own automated test.

### 2.5 Subscription gate (no payments in Stage 2)

Trial users and developer accounts are the only users. Engine entitlement = trial active **or** permanent. When a trial ends: new entries blocked, existing positions and their SL/TP untouched and still managed while the terminal runs. Payments are not built; there is no way to pay.

---

## 3. Windows hosting requirements

- **Windows 10/11 or Windows Server** with a desktop session (MT5 is a GUI program). The session must stay logged in and unlocked; the VPS should auto-login and auto-start the supervisor after reboot.
- **One portable MT5 install per subscriber** (separate data folder), each launched by its own Windows user or at minimum its own folder with locked permissions.
- **Python 3** on the same host for workers. Exact version fixed in M1.
- **Memory/CPU**: I do **not** have a measured figure. Typical guidance is a few hundred MB per terminal plus roughly 2 GB for Windows itself; scanning many symbols on four timeframes adds more. **M1 will measure real RAM and CPU per terminal** and the capacity numbers below will be updated from that.
- **Network**: outbound HTTPS to our API and to Deriv's MT5 servers. Inbound: none from the internet except management access restricted by IP/VPN.
- **Updates and restarts**: Windows updates will reboot the host. Supervisor must restart cleanly and reconcile before trading.
- **Time**: MT5 candles use broker server time. All timeframe boundaries (W1/D1 opens) come from broker data, never from the host's clock.
- **Licensing**: some providers include the Windows license in the VPS price (Contabo does and does not allow bringing your own). Running many users' terminals on one Windows desktop is a licensing grey area for desktop Windows; use Windows Server plans from the provider and confirm their terms for several concurrent terminals.

---

## 4. Security design

| Area | Design |
|---|---|
| Credentials | Stored only as AES-256-GCM ciphertext (helper already built and tested in Stage 1). Key held outside the database. Only the **trading (master) password** is accepted — never a withdrawal password, and for demo accounts the password protects virtual money only. Never logged, never exported, never shown after entry. |
| Delivery to worker | A worker host authenticates to the Worker API with its own API key (hashed in the database, rotatable). It can only fetch credentials for accounts **assigned to that host**. Delivered over TLS, kept in memory only. Upgrade path before real money: encrypt each credential to the assigned host's public key so a web-server or database compromise alone cannot read it. |
| Tenant isolation | Every query scoped by user. One terminal, one data folder, one Windows user per subscriber. Tests assert user A can never read user B's accounts, positions, logs or settings. |
| Host hardening | No inbound ports; management through a restricted channel; automatic login only for the service account; disk encryption where the provider offers it; host OS patched on a schedule; antivirus left on. |
| Worker API | Per-host key, rate limits, request signing with timestamp (replay protection), strict schema validation, every command idempotent. |
| Audit | Connect/disconnect, enable/disable engines, setting changes, kill-switch events, every order and rejection are logged with user and time. |
| Blast radius | A compromised Windows host exposes only the accounts assigned to it, which in Stage 2 are demo accounts. Before real money, the per-host key encryption above and smaller hosts become mandatory. |
| Kill switches | Global, per host, per user, per engine. Checked before every order. |

---

## 5. Estimated monthly costs

Only figures I verified are priced; everything else is marked.

**Verified:** [Contabo Windows VPS](https://contabo.com/en/windows-servers-vps/) (retrieved 2026-12-12; the page text was partly garbled, so confirm at checkout). Windows license included. Prices shown "for the first 24 months"; the price afterwards, and whether the shown figure includes VAT, were not clear.

| Plan | vCPU / RAM / disk | Price |
|---|---|---|
| Cloud VPS 4 | 4 / 8 GB / 100 GB SSD | €6.40 / month |
| Cloud VPS 6 | 6 / 12 GB / 200 GB SSD | €8.30 / month |
| Cloud VPS 8 | 8 / 24 GB / 300 GB SSD | €15.50 / month |

**Phased cost plan**

| Phase | What runs | Hosting cost |
|---|---|---|
| M0–M2 (design, strategy library, fake-broker tests) | Everything runs on Linux/your computer with recorded candle data | **$0** |
| M1 spike (read-only MT5 on one demo account) | Needs *any* Windows machine for a day or two. **Do you have a Windows PC?** If yes, $0. If not, one month of a small Windows VPS | $0 or about €6.40 for one month |
| Demo pilot (you + up to 4 developers, 5 demo terminals) | One Windows VPS (Cloud VPS 4 is probably enough; M1 will confirm) | **≈ €6.40 / month** (introductory price) |
| Web app + database for the pilot | Can run on your computer during development. Production hosting **not yet priced**; I will present 2–3 options with real prices before you commit | not priced |
| Beyond the pilot (trial users) | One Windows VPS per N terminals; N is **unmeasured**. Illustration only: if N were 6–10 on Cloud VPS 4, cost per user ≈ €0.64–1.07 / month; if N were 15–20 on Cloud VPS 8, ≈ €0.78–1.03 | measure first |

Other costs to expect, not yet priced: email sending, backups of the database, monitoring/alerting, a domain. CI (automatic tests on GitHub) is free for public repositories and has a free allowance for private ones.

**Cost guardrails I will follow:** nothing is purchased by me; I will only name a plan and price and wait for your approval; I will recommend shutting down any rented server at the end of a spike.

---

## 6. Swing SMC strategy — proposed technical definitions (NEED YOUR APPROVAL)

Your six steps are kept exactly, in order. The wording below is how I propose to make each step *computable*. **Where I had to choose, I list the alternatives. Please correct anything that differs from how you actually trade.** I would also like 3–5 annotated chart examples (BUY and SELL, a synthetic index plus Gold or US30) to build the golden tests from.

### 6.0 Shared building blocks (proposed)

- **Swing high / low (fractal):** a candle whose high (low) is higher (lower) than the `N` candles on each side. `N` is configurable per timeframe. *Choice needed: default N.* 
- **Structure:** trend is **bullish** if the last two confirmed swing lows and highs are rising (HL/HH), **bearish** if falling (LH/LL), otherwise **undefined → no trade**.
- **BOS vs CHoCH:** a break of a swing level *in the trend direction* = BOS; a break *against* the trend = CHoCH. *Choice needed: break = candle **close** beyond the level (proposed) or any wick beyond it.*
- **Displacement (impulse):** a move that breaks structure in a few candles with candle bodies large relative to recent average. *Choice needed: how to measure "large" (e.g. body ≥ k × average body or ATR); I will not pick k without you.*
- **Order Block (OB):** the **last opposite-colour candle before a displacement that breaks structure**. Bullish OB = last down candle before the up-move; bearish OB = last up candle before the down-move. *Choice needed: zone = candle **body** or full **range** (high–low).* An OB is **valid** while **unmitigated** (price has not closed through it).
- **Fair Value Gap (FVG):** three-candle pattern where candle 1's high is below candle 3's low (bullish) or candle 1's low is above candle 3's high (bearish); the gap is the zone. Valid until filled. *Choice: minimum size filter, if any.*
- **Breaker Block:** an OB of the *opposite* direction that **failed** (price closed through it) and was then retested from the other side; the failed zone flips role. *Choice needed: confirm this is your meaning.*
- **Liquidity level:** a confirmed swing high (above) or swing low (below) where stops are assumed to rest.
- **Liquidity sweep:** price trades beyond the level then returns. *Choice needed: (a) **wick-and-close-back** — candle's wick exceeds the level and it **closes back on the original side** (proposed), or (b) wick beyond the level is enough.*

### 6.1 Step 1 — W1: recent pullback, major Order Block, directional context
- **Bias** = W1 structure from 6.0 (bullish → look for BUYs, bearish → SELLs).
- **Recent pullback** = the most recent counter-trend leg on W1 (a retracement after the last impulse in the trend direction).
- **Major OB** = the W1 OB that originated the most recent impulse leg, still unmitigated. *Choice needed: if there are several, which is "major" — most recent, largest, or the one the pullback is reaching into? I propose "the unmitigated W1 OB nearest to current price in the direction of the pullback", pending your confirmation.*
- **Output:** `{bias, pullback leg, W1 OB zone}` or **no setup**.

### 6.2 Step 2 — D1: refine OB, establish POI, check weekly alignment
- **Refined OB:** the D1 OB that lies **inside or overlaps** the W1 OB zone and has the **same direction**.
- **POI** = that D1 OB zone (clipped to the part inside the W1 OB). 
- **Alignment check:** D1 structure direction agrees with W1 bias, **or** D1 is in a counter-move that is retracing into the W1 OB (proposed). Otherwise no setup.

### 6.3 Step 3 — H4: reach OB, identify liquidity reference, wait for and confirm sweep
- **Reach:** an H4 OB that lies inside or overlaps the D1 POI becomes the **active H4 OB**; the setup is armed when price **enters** it.
- **"First relevant swing/step inside the Order Block" (your liquidity reference):** this is the step I most need you to confirm. My understanding, for a SELL (mirrored for BUY): once price is inside the bearish H4 OB, the **first swing high that forms inside the zone** (the first "step up") is the liquidity reference — the stops resting just above it. *Alternatives: (i) first swing **within the OB's price range** by time (proposed); (ii) the OB's own high/low; (iii) the swing on a lower timeframe inside the OB. Please tell me, ideally with a chart.*
- **Sweep:** price trades beyond the reference by the rule chosen in 6.0.
- **H4 confirmation:** the sweep is confirmed when the **H4 candle closes** back on the original side (proposed, under option (a)). The setup then moves to M15.
- **Setup expiry:** a setup is cancelled if H4 closes **through** the OB against the bias, or after a maximum age. *Choice needed: maximum age and whether a second sweep re-arms the setup.*

### 6.4 Step 4 — M15: CHoCH, then strongest confluence zone
- After H4 sweep confirmation, wait for an **M15 CHoCH** in the trade direction: for a SELL, an M15 **close below the most recent confirmed M15 swing low** formed after (or at) the sweep.
- The CHoCH candle(s) form the displacement from which entry zones are taken.
- No CHoCH before the H4 sweep confirmation counts.

### 6.5 Step 5 — Entry: strongest confluence among Breaker, FVG, Order Block
- **Candidates:** every valid M15 Breaker, FVG and OB created by (or immediately around) the CHoCH displacement, in the trade direction.
- **"Strongest confluence":** you did not give a scoring rule and I will not invent weights. **Proposal for approval, not a decision:** rank candidates by (1) how many other candidate zones **overlap** it (more overlap = stronger), then (2) whether it lies inside the H4 OB and D1 POI, then (3) proximity to the sweep extreme. *Alternatives: weighted score; fixed priority such as Breaker > FVG > OB. Please choose or give your own order.*
- **Entry price within the zone and order type** (limit at the zone edge, at 50%, or market on touch): **not specified — please choose.**
- If no candidate is valid → no trade.

### 6.6 Step 6 — Stop loss (your rule, implemented as stated)
- **SELL:** SL **above** the liquidity sweep extreme. **BUY:** SL **below** the sweep extreme.
- *Choice needed: buffer beyond the extreme (e.g. spread plus X points). I will not default this.* The stop must also respect the symbol's minimum stop distance; if it cannot, **skip the trade** (never move the stop to fit).

### 6.7 Take profit — **UNDEFINED, not chosen by me**
Options you could pick from, with no preference from me: fixed risk-reward multiple; next opposing liquidity level; opposite-side higher-timeframe OB; partial targets with break-even. Until you approve one, **the engine runs in signal-only mode** (records setups, places no orders). Position sizing depends only on the SL distance, so it is unaffected.

### 6.8 Pre-trade checks (proposed; thresholds are yours to set)
Symbol tradable and market open; spread below a configurable maximum; lot within min/max/step and available margin; SL/TP valid for the broker's stop level; daily-loss and combined-loss gates open; subscription entitlement; kill switches clear; no existing position or pending order for the same setup. Maximum simultaneous trades per symbol / per engine: **not specified — please choose.**

### 6.9 Market notes
Synthetic indices trade 24/7, so W1/D1 candle boundaries come from the broker's server time, and the "weekend gap" concept does not apply to them; Gold and US30 have sessions and gaps. Instruments are discovered dynamically from the connected account, not hard-coded. Behaviour of the strategy on every instrument class will be reviewed separately in the signal-only phase.

---

## 7. Risk and protection design (defaults preserved)

- **Defaults:** Swing $10, Scalping $5, Combined $15 per day. These are daily limits, not per-trade risk. Restore-defaults action returns exactly these values.
- **Daily result (no double counting), proposed method:** for each position, today's contribution = (current value, or final value if closed today) − (value at the start of the trading day; zero if opened today). Value = profit + swap + commission. Engine result = sum of its positions (identified by magic number); combined = both engines. A limit is reached when the **loss** (negative result) ≥ limit. *Please confirm.*
- **Trading day:** user-configurable timezone with the reset at local midnight (default UTC; your preference?). Handles DST by using the timezone rules, not fixed offsets.
- **At an engine limit:** that engine opens nothing new; existing positions keep their SL/TP and are managed. **At the combined limit:** both stop opening.
- **Profit target:** per-engine, optional, with a switch "pause new entries when reached".
- **Lot sizing:** fixed per engine, risk-based per engine (needs SL distance), or custom; validated against the symbol's min/max/step and margin **before** the order; changing a setting never alters open positions.
- **Honest limit:** these are safeguards, not guarantees. Gaps and slippage can exceed them; the UI will say so.

## 8. Scalping — disabled
Settings rows exist so the UI can show them, but `enabled` cannot become true: rejected in the settings API, blocked by a database CHECK while no approved rule-set version exists, and ignored by the worker. It is enabled only after you supply exact rules and I present definitions for approval, as in section 6.

---

## 9. Implementation plan

Each milestone ends with a short report, runs the Stage 1 regression gate, and waits for your go-ahead.

| # | Milestone | Deliverable | Exit criteria | Cost |
|---|---|---|---|---|
| M0 | Approvals | You answer section 11 | Signed-off definitions list | $0 |
| M1 | **Feasibility spike** (read-only, no orders) | On one Deriv demo account: initialise, log in, read account/symbols/candles for W1/D1/H4/M15 on a synthetic index, Gold, US30; read trade mode; measure RAM/CPU per terminal | Exact symbol names, Python/package version that works, demo-detection proven, measured resource numbers | $0 – €6.40 |
| M2 | Strategy library (signal-only) | Pure-Python structure/OB/FVG/breaker/sweep/CHoCH detectors, setup state machine, fake broker | Unit + golden tests pass on your annotated examples | $0 |
| M3 | Platform backend | Additive migrations (worker hosts, terminals, assignments, heartbeats, signals, orders, risk snapshots, events, kill switches), Worker API with host auth, demo-only locks, kill switches | New + Stage 1 tests green | $0 |
| M4 | Connection page (demo only) | Enter login/server/password, validate through the worker, show status, balance, equity, currency, leverage, positions, history; disconnect/reconnect | Works end-to-end on your demo account | pilot VPS |
| M5 | Risk manager + settings | Lot modes, validation, daily limits/targets, restore defaults, timezone day boundary | Risk tests incl. day-boundary and double-count cases pass | $0 |
| M6 | Windows worker + supervisor | Adapter, heartbeat, reconciliation, restart recovery, order gate (**off**) | Fault-injection suite passes against fake broker; read-only run on demo | pilot VPS |
| M7 | Signal-only soak | Engine detects setups on live demo data; no orders. Dashboard shows signals, engine status, honest empty states | ≥ 2 weeks; you review each signal against your own analysis; mismatches fixed | pilot VPS |
| M8 | Demo orders | Only after you approve take-profit and entry rules; orders on demo accounts only | Fault-injection and soak (≥ 2 weeks) with zero duplicate orders, zero rule violations | pilot VPS |
| — | Real-money, payments | **Not part of Stage 2** | — | — |

Dashboard items from your spec (engine status, connection status, active symbol, open positions, floating and daily P/L, target and loss progress, history, engine settings) land in M4–M7, using real data only.

---

## 10. Testing requirements

**Regression (every merge):** the 24 existing tests, the 21-step browser test, type-check and production build.

**Strategy library**
- Unit tests for every detector with hand-built candle fixtures (including edge cases: equal highs, inside bars, gaps, missing candles).
- **Golden tests** from your annotated charts: given the same candles, the engine must find the same W1 OB, D1 POI, H4 OB, reference level, sweep, CHoCH, entry zone and SL.
- Mirror tests: every BUY test has a SELL mirror producing the mirrored result.
- Determinism: same input → same output; no dependence on wall-clock time.
- Negative tests: each step missing or out of order → no setup.

**Risk and lot sizing**
- Daily P/L: positions opened before the day boundary and closed after it; floating vs realised; partial closes; no double counting.
- Limits: engine limit and combined limit stop new entries, existing positions untouched; restore defaults.
- Timezones: DST changes, day-boundary at different offsets.
- Lot validation: below min, above max, off-step, insufficient margin → refused, never rounded into an invalid order.

**Broker adapter and worker (fake broker + Windows demo)**
- Fault injection: requote, invalid stops, trade disabled, market closed, partial fill, disconnect mid-order, terminal crash, host reboot, API unreachable, stale data, clock/time-offset change. Required result: **no duplicate order, no order without SL, no order outside rules, state correct after restart.**
- Contract tests on a real Deriv demo account for each adapter call.

**Security**
- Demo-only locks: attempt REAL account, wrong server, mode forced via API → all refused (one test per lock).
- Tenant isolation across every new endpoint; worker keys cannot read other hosts' accounts.
- Credentials never appear in logs, exports, error messages or API responses.
- Kill switches stop trading within a defined time (target set when approved).
- Scalping cannot be enabled by any path.

**Operational**
- Capacity: measured RAM/CPU with 1, 3, 5 terminals scanning the full symbol list.
- Recovery drills: restart worker, restart terminal, reboot host, restore database backup.
- Monitoring: heartbeat gap raises an alert; dashboard shows stale connections honestly.

**Acceptance for Stage 2 completion:** all of the above pass; ≥ 2 weeks signal-only and ≥ 2 weeks demo-order soak reviewed by you; nothing enabled for real money.

---

## 11. Decisions I need from you

1. **Windows machine** for M1: do you have one (free), or may I plan one month of a Windows VPS (about €6.40)?
2. **Integration option:** approve Option A (Windows host + official Python package + pure strategy library)?
3. **Pilot hosting:** approve naming Contabo Cloud VPS 4 as the pilot host *only after* M1 measurements, or do you prefer another provider?
4. **Swing definitions** (section 6): fractal `N` per timeframe; close-vs-wick for breaks; how to measure "displacement"; OB zone = body or range; what makes a W1 OB "major"; your meaning of "first relevant swing/step inside the OB"; sweep rule (wick-and-close-back or wick only); breaker definition; setup expiry rules.
5. **Confluence ranking:** my proposed overlap-based ranking, a weighted score, or a fixed priority order.
6. **Entry price and order type** within the chosen zone.
7. **SL buffer** beyond the sweep extreme.
8. **Take-profit rule** (or confirm signal-only until you decide).
9. **Limits:** maximum spread, maximum simultaneous trades per symbol and per engine.
10. **Trading-day timezone** default and reset time.
11. **Annotated chart examples** (3–5) for golden tests.
12. **Deriv terms:** please check with Deriv that a service operating customers' MT5 accounts via login is permitted, before any real-money phase.

---

## Sources
- [MetaTrader5 on PyPI](https://pypi.org/project/MetaTrader5/)
- [mt5linux on PyPI](https://pypi.org/project/mt5linux/)
- [Deriv MT5 demo account](https://deriv.com/trading-platforms/mt5/mt5-demo-account)
- [Deriv: MT5 Expert Advisors](https://deriv.com/partners/academy/articles/promote-deriv-mt5-expert-advisors)
- [Contabo Windows VPS plans](https://contabo.com/en/windows-servers-vps/)
