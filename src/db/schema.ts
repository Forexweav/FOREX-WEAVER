import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * Forex Weaver database schema.
 *
 * Conventions:
 *  - All money is stored as integer minor units (cents) in `*_minor` columns.
 *  - Secrets (passwords, session tokens, one-time tokens) are stored only as hashes.
 *  - Broker credentials are stored only as AES-256-GCM ciphertext.
 *  - Subscription revenue, affiliate commissions and user trading deposits live in
 *    separate tables/categories and must never be merged.
 *
 * Stage 1 (auth/profile) tables are used by the app today. The remaining tables are
 * the schema for Stages 2-6 so later stages plug in without reshaping the database.
 */

// ---------- Enums ----------
export const roleEnum = pgEnum("role", ["owner", "developer", "subscriber"]);
export const userStatusEnum = pgEnum("user_status", ["active", "suspended", "pending_deletion"]);
export const emailTokenTypeEnum = pgEnum("email_token_type", ["verify_email", "reset_password"]);
export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "trial",
  "active",
  "expired",
  "cancelled",
  "permanent",
]);
export const paymentCategoryEnum = pgEnum("payment_category", [
  "subscription",
  "trading_deposit",
  "trading_withdrawal",
]);
export const paymentMethodEnum = pgEnum("payment_method", ["mtn_momo", "airtel_money", "usdt"]);
export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "verified",
  "failed",
  "refunded",
  "disputed",
]);
export const commissionStatusEnum = pgEnum("commission_status", ["pending", "approved", "paid", "void"]);
export const withdrawalStatusEnum = pgEnum("withdrawal_status", ["requested", "approved", "paid", "rejected"]);
export const withdrawalKindEnum = pgEnum("withdrawal_kind", ["affiliate_commission", "owner_proceeds"]);
export const accountModeEnum = pgEnum("account_mode", ["demo", "real"]);
export const connectionStatusEnum = pgEnum("connection_status", [
  "disconnected",
  "connecting",
  "connected",
  "auth_failed",
  "error",
]);
export const engineEnum = pgEnum("engine", ["scalping", "swing"]);
export const lotModeEnum = pgEnum("lot_mode", ["fixed", "risk_based"]);
export const moderationStatusEnum = pgEnum("moderation_status", ["visible", "hidden", "removed"]);
export const feedbackCategoryEnum = pgEnum("feedback_category", [
  "general",
  "feature_suggestion",
  "bug_report",
  "trading_problem",
  "payment_problem",
  "performance_complaint",
]);
export const feedbackStatusEnum = pgEnum("feedback_status", ["pending", "in_progress", "resolved"]);

// ---------- Users & auth (Stage 1) ----------
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Human-friendly unique account ID shown to the user, e.g. FW-7K2M9QXA */
    accountId: varchar("account_id", { length: 16 }).notNull(),
    username: varchar("username", { length: 32 }).notNull(),
    usernameLower: varchar("username_lower", { length: 32 }).notNull(),
    email: varchar("email", { length: 254 }).notNull(),
    emailLower: varchar("email_lower", { length: 254 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    role: roleEnum("role").notNull().default("subscriber"),
    status: userStatusEnum("status").notNull().default("active"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    referralCode: varchar("referral_code", { length: 16 }).notNull(),
    referredByUserId: uuid("referred_by_user_id"),
    /** Registered via the private developer link rather than public sign-up */
    registeredViaDeveloperLink: boolean("registered_via_developer_link").notNull().default(false),
    /** Owner-assigned permissions for developer accounts, e.g. ["view_users","manage_feedback"] */
    permissions: jsonb("permissions").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_account_id_uq").on(t.accountId),
    uniqueIndex("users_username_lower_uq").on(t.usernameLower),
    uniqueIndex("users_email_lower_uq").on(t.emailLower),
    uniqueIndex("users_referral_code_uq").on(t.referralCode),
    index("users_referred_by_idx").on(t.referredByUserId),
  ],
);

export const profiles = pgTable("profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  displayName: varchar("display_name", { length: 60 }),
  bio: varchar("bio", { length: 500 }),
  avatarPath: text("avatar_path"),
  country: varchar("country", { length: 2 }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the session token; the raw token only lives in the user's cookie */
    idHash: varchar("id_hash", { length: 64 }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ip: varchar("ip", { length: 64 }),
    userAgent: varchar("user_agent", { length: 300 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId), index("sessions_expires_idx").on(t.expiresAt)],
);

export const emailTokens = pgTable(
  "email_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: emailTokenTypeEnum("type").notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("email_tokens_hash_uq").on(t.tokenHash), index("email_tokens_user_idx").on(t.userId)],
);

/** Rate-limit counters (works across multiple app instances). */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: varchar("key", { length: 200 }).primaryKey(),
    count: integer("count").notNull().default(0),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
  },
);

/**
 * Developer allowlist: at most five authorized accounts in total, including the owner.
 * The cap is enforced in application code inside a transaction and by `slot` uniqueness (1..5).
 */
export const developerSlots = pgTable(
  "developer_slots",
  {
    slot: integer("slot").primaryKey(), // 1..5
    email: varchar("email", { length: 254 }),
    invitedEmail: varchar("invited_email", { length: 254 }),
    inviteTokenHash: varchar("invite_token_hash", { length: 64 }),
    inviteExpiresAt: timestamp("invite_expires_at", { withTimezone: true }),
    claimedByUserId: uuid("claimed_by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("developer_slots_email_uq").on(t.email)],
);

// ---------- Subscriptions (Stage 3) ----------
export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: subscriptionStatusEnum("status").notNull().default("permanent"),
    trialStartsAt: timestamp("trial_starts_at", { withTimezone: true }),
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true }),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("subscriptions_user_uq").on(t.userId)],
);

// ---------- Payments (Stage 3) ----------
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    category: paymentCategoryEnum("category").notNull(),
    method: paymentMethodEnum("method").notNull(),
    /** Unique reference we generate and give to the payment provider */
    reference: varchar("reference", { length: 64 }).notNull(),
    amountMinor: integer("amount_minor").notNull(),
    currency: varchar("currency", { length: 8 }).notNull().default("USD"),
    status: paymentStatusEnum("status").notNull().default("pending"),
    providerTxId: varchar("provider_tx_id", { length: 200 }),
    providerFeeMinor: integer("provider_fee_minor").notNull().default(0),
    /** Set only by server-side verification against the provider, never from user claims */
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    failureReason: text("failure_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("payments_reference_uq").on(t.reference),
    uniqueIndex("payments_provider_tx_uq").on(t.method, t.providerTxId),
    index("payments_user_idx").on(t.userId),
  ],
);

export const paymentCases = pgTable("payment_cases", {
  id: uuid("id").primaryKey().defaultRandom(),
  paymentId: uuid("payment_id")
    .notNull()
    .references(() => payments.id),
  kind: varchar("kind", { length: 16 }).notNull(), // "refund" | "dispute"
  amountMinor: integer("amount_minor"),
  note: text("note"),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- Referrals & commissions (Stage 4) ----------
/** Owner-configurable affiliate plan. Only one row is active at a time. */
export const affiliatePlans = pgTable("affiliate_plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 80 }).notNull(),
  /** Commission in basis points (1000 = 10%). Set by the owner; no default earnings are promised. */
  commissionBps: integer("commission_bps").notNull(),
  /** Days a payment must age (refund window) before its commission becomes payable */
  holdDays: integer("hold_days").notNull().default(14),
  minPayoutMinor: integer("min_payout_minor").notNull().default(1000),
  active: boolean("active").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const referrals = pgTable(
  "referrals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    referrerUserId: uuid("referrer_user_id")
      .notNull()
      .references(() => users.id),
    referredUserId: uuid("referred_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Anti-fraud signals captured at registration (hashed) */
    signupIpHash: varchar("signup_ip_hash", { length: 64 }),
    flagged: boolean("flagged").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("referrals_referred_uq").on(t.referredUserId), index("referrals_referrer_idx").on(t.referrerUserId)],
);

export const commissions = pgTable(
  "commissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    referralId: uuid("referral_id")
      .notNull()
      .references(() => referrals.id),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id),
    planId: uuid("plan_id").references(() => affiliatePlans.id),
    amountMinor: integer("amount_minor").notNull(),
    status: commissionStatusEnum("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // One commission per eligible payment prevents duplicates
  (t) => [uniqueIndex("commissions_payment_uq").on(t.paymentId)],
);

export const withdrawals = pgTable("withdrawals", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  kind: withdrawalKindEnum("kind").notNull(),
  amountMinor: integer("amount_minor").notNull(),
  method: paymentMethodEnum("method").notNull(),
  /** Phone number or wallet address */
  destination: varchar("destination", { length: 200 }).notNull(),
  status: withdrawalStatusEnum("status").notNull().default("requested"),
  providerFeeMinor: integer("provider_fee_minor").notNull().default(0),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- Trading (Stage 2) ----------
export const mt5Accounts = pgTable(
  "mt5_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    login: varchar("login", { length: 32 }).notNull(),
    server: varchar("server", { length: 120 }).notNull(),
    mode: accountModeEnum("mode").notNull().default("demo"),
    /** AES-256-GCM ciphertext (iv.tag.data, base64). Never plaintext. Withdrawal passwords are never requested. */
    credentialsCiphertext: text("credentials_ciphertext").notNull(),
    status: connectionStatusEnum("status").notNull().default("disconnected"),
    currency: varchar("currency", { length: 8 }),
    leverage: integer("leverage"),
    lastConnectedAt: timestamp("last_connected_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("mt5_accounts_user_login_server_uq").on(t.userId, t.login, t.server)],
);

/** Account-wide risk protection and trading-day configuration. */
export const accountRiskSettings = pgTable("account_risk_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  /** Defaults: combined $15 */
  combinedDailyLossMinor: integer("combined_daily_loss_minor").notNull().default(1500),
  tradingTimezone: varchar("trading_timezone", { length: 64 }).notNull().default("UTC"),
  /** DEMO is the recommended initial mode; REAL requires explicit confirmation */
  activeMode: accountModeEnum("active_mode").notNull().default("demo"),
  realModeConfirmedAt: timestamp("real_mode_confirmed_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Per-engine settings: one row per (user, engine). Original defaults: swing $10, scalping $5 daily loss. */
export const engineSettings = pgTable(
  "engine_settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    engine: engineEnum("engine").notNull(),
    enabled: boolean("enabled").notNull().default(false),
    lotMode: lotModeEnum("lot_mode").notNull().default("fixed"),
    fixedLot: varchar("fixed_lot", { length: 16 }).notNull().default("0.01"),
    riskPercent: varchar("risk_percent", { length: 8 }),
    dailyLossLimitMinor: integer("daily_loss_limit_minor").notNull(),
    dailyProfitTargetMinor: integer("daily_profit_target_minor"),
    /** Configurable: whether reaching the daily profit target pauses new entries */
    pauseOnTarget: boolean("pause_on_target").notNull().default(false),
    /** Strategy parameters; scalping rules are supplied and approved separately before live use */
    strategyParams: jsonb("strategy_params").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("engine_settings_user_engine_uq").on(t.userId, t.engine)],
);

export const tradeLog = pgTable(
  "trade_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mt5AccountId: uuid("mt5_account_id").references(() => mt5Accounts.id, { onDelete: "set null" }),
    engine: engineEnum("engine").notNull(),
    symbol: varchar("symbol", { length: 40 }).notNull(),
    ticket: varchar("ticket", { length: 40 }),
    direction: varchar("direction", { length: 4 }).notNull(),
    volume: varchar("volume", { length: 16 }).notNull(),
    openedAt: timestamp("opened_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    realizedPnlMinor: integer("realized_pnl_minor"),
    meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  },
  (t) => [index("trade_log_user_idx").on(t.userId, t.openedAt)],
);

// ---------- Community (Stage 5) ----------
export const profitUploads = pgTable(
  "profit_uploads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    filePath: text("file_path").notNull(),
    caption: varchar("caption", { length: 300 }),
    /** Always displayed as "user-submitted result, not independently verified" */
    moderation: moderationStatusEnum("moderation").notNull().default("visible"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("profit_uploads_user_idx").on(t.userId)],
);

export const contentReports = pgTable("content_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  reporterUserId: uuid("reporter_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  profitUploadId: uuid("profit_upload_id").references(() => profitUploads.id, { onDelete: "cascade" }),
  reason: varchar("reason", { length: 500 }).notNull(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const feedback = pgTable(
  "feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: feedbackCategoryEnum("category").notNull(),
    rating: integer("rating").notNull(), // 1-5, validated in app and by CHECK in migration
    body: text("body").notNull(),
    attachmentPath: text("attachment_path"),
    status: feedbackStatusEnum("status").notNull().default("pending"),
    adminResponse: text("admin_response"),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("feedback_user_idx").on(t.userId), index("feedback_status_idx").on(t.status)],
);

export const announcements = pgTable("announcements", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 160 }).notNull(),
  body: text("body").notNull(),
  publishedByUserId: uuid("published_by_user_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Owner-editable settings: community links, contact details. Never invented in code. */
export const platformSettings = pgTable("platform_settings", {
  key: varchar("key", { length: 80 }).primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const helpArticles = pgTable("help_articles", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 120 }).notNull(),
  section: varchar("section", { length: 40 }).notNull(), // faq | guide | setup | troubleshooting
  title: varchar("title", { length: 200 }).notNull(),
  body: text("body").notNull(),
  published: boolean("published").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("help_articles_slug_uq").on(t.slug)]);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 40 }).notNull(),
    body: text("body").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.readAt)],
);

// ---------- Administration (Stage 6) ----------
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    action: varchar("action", { length: 80 }).notNull(),
    targetType: varchar("target_type", { length: 40 }),
    targetId: varchar("target_id", { length: 80 }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    ip: varchar("ip", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_logs_actor_idx").on(t.actorUserId), index("audit_logs_action_idx").on(t.action, t.createdAt)],
);

// ---------- Stage 2 / M3: trading platform backend (additive; demo-only) ----------
export const ruleSetStatusEnum = pgEnum("rule_set_status", ["draft", "approved", "retired"]);
export const signalStateEnum = pgEnum("signal_state", ["armed", "swept", "choch", "entry_zone", "expired", "invalidated"]);

/** A Windows machine that runs MT5 terminals and workers. Authenticates with an HMAC secret (stored encrypted). */
export const workerHosts = pgTable(
  "worker_hosts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 80 }).notNull(),
    /** AES-256-GCM ciphertext of the host's signing secret. The secret itself is shown once at creation. */
    secretCiphertext: text("secret_ciphertext").notNull(),
    active: boolean("active").notNull().default(true),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("worker_hosts_name_uq").on(t.name)],
);

/** Replay protection: each signed request carries a nonce that can be used once. */
export const workerNonces = pgTable(
  "worker_nonces",
  {
    hostId: uuid("host_id")
      .notNull()
      .references(() => workerHosts.id, { onDelete: "cascade" }),
    nonce: varchar("nonce", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("worker_nonces_pk").on(t.hostId, t.nonce), index("worker_nonces_created_idx").on(t.createdAt)],
);

/** Which host runs which account. One host per account. */
export const terminalAssignments = pgTable(
  "terminal_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: uuid("host_id")
      .notNull()
      .references(() => workerHosts.id, { onDelete: "cascade" }),
    mt5AccountId: uuid("mt5_account_id")
      .notNull()
      .references(() => mt5Accounts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("terminal_assignments_account_uq").on(t.mt5AccountId), index("terminal_assignments_host_idx").on(t.hostId)],
);

/** Latest heartbeat per host. A stale heartbeat is shown honestly as "unknown", never as healthy. */
export const workerHeartbeats = pgTable("worker_heartbeats", {
  hostId: uuid("host_id")
    .primaryKey()
    .references(() => workerHosts.id, { onDelete: "cascade" }),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
});

/** Emergency stops. scope: global | host | user | engine. Checked before every order and signal. */
export const killSwitches = pgTable(
  "kill_switches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scope: varchar("scope", { length: 10 }).notNull(),
    hostId: uuid("host_id").references(() => workerHosts.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    engine: engineEnum("engine"),
    reason: varchar("reason", { length: 300 }).notNull(),
    active: boolean("active").notNull().default(true),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    clearedAt: timestamp("cleared_at", { withTimezone: true }),
  },
  (t) => [index("kill_switches_active_idx").on(t.active, t.scope)],
);

/**
 * Versioned strategy definitions. Nothing may be "approved" without the owner approving it.
 * A DB CHECK prevents any scalping rule set from being approved at all in Stage 2.
 */
export const ruleSetVersions = pgTable(
  "rule_set_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    engine: engineEnum("engine").notNull(),
    name: varchar("name", { length: 80 }).notNull(),
    version: integer("version").notNull(),
    status: ruleSetStatusEnum("status").notNull().default("draft"),
    /** Parameters and definitions; contains only what the owner has approved once status = approved */
    definition: jsonb("definition").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    approvedByUserId: uuid("approved_by_user_id").references(() => users.id, { onDelete: "set null" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("rule_set_versions_uq").on(t.engine, t.name, t.version)],
);

/** Signal-only output: setups the engine has detected. No orders exist in Stage 2. */
export const signals = pgTable(
  "signals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mt5AccountId: uuid("mt5_account_id").references(() => mt5Accounts.id, { onDelete: "set null" }),
    engine: engineEnum("engine").notNull(),
    ruleSetVersionId: uuid("rule_set_version_id").references(() => ruleSetVersions.id),
    symbol: varchar("symbol", { length: 40 }).notNull(),
    direction: varchar("direction", { length: 4 }).notNull(),
    state: signalStateEnum("state").notNull(),
    /** Deterministic id for the setup so reprocessing never creates duplicates */
    setupKey: varchar("setup_key", { length: 120 }).notNull(),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    detectedAt: timestamp("detected_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("signals_setup_key_uq").on(t.userId, t.setupKey, t.state), index("signals_user_idx").on(t.userId, t.detectedAt)],
);

/** Worker and engine event log (connection changes, rejections, kill-switch hits). */
export const tradingEvents = pgTable(
  "trading_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    hostId: uuid("host_id").references(() => workerHosts.id, { onDelete: "set null" }),
    kind: varchar("kind", { length: 60 }).notNull(),
    message: varchar("message", { length: 500 }).notNull(),
    data: jsonb("data").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("trading_events_user_idx").on(t.userId, t.createdAt)],
);


// ---------- Terms and Conditions acceptance ----------
export const termsAcceptances = pgTable(
  "terms_acceptances",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    termsVersion: varchar("terms_version", { length: 40 }).notNull(),
    source: varchar("source", { length: 32 }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull().defaultNow(),
    ip: varchar("ip", { length: 64 }),
  },
  (t) => [index("terms_acceptances_user_idx").on(t.userId), index("terms_acceptances_version_idx").on(t.termsVersion)],
);
