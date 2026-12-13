-- Stage 2 safety locks. These are deliberately removed only by a later, owner-approved migration.

-- 1. DEMO ONLY: no account row or setting can be anything but demo.
ALTER TABLE "mt5_accounts" ADD CONSTRAINT "mt5_accounts_demo_only" CHECK ("mode" = 'demo');--> statement-breakpoint
ALTER TABLE "account_risk_settings" ADD CONSTRAINT "account_risk_settings_demo_only" CHECK ("active_mode" = 'demo' AND "real_mode_confirmed_at" IS NULL);--> statement-breakpoint

-- 2. SCALPING stays disabled until the owner supplies and approves its rules.
ALTER TABLE "engine_settings" ADD CONSTRAINT "engine_settings_scalping_disabled" CHECK ("engine" <> 'scalping' OR "enabled" = false);--> statement-breakpoint
ALTER TABLE "rule_set_versions" ADD CONSTRAINT "rule_set_scalping_not_approved" CHECK ("engine" <> 'scalping' OR "status" <> 'approved');--> statement-breakpoint
ALTER TABLE "signals" ADD CONSTRAINT "signals_swing_only" CHECK ("engine" = 'swing');--> statement-breakpoint

-- 3. A rule set is only "approved" with a recorded approver and time.
ALTER TABLE "rule_set_versions" ADD CONSTRAINT "rule_set_approval_recorded" CHECK ("status" <> 'approved' OR ("approved_by_user_id" IS NOT NULL AND "approved_at" IS NOT NULL));--> statement-breakpoint

-- 4. Kill-switch scope must match the fields it uses.
ALTER TABLE "kill_switches" ADD CONSTRAINT "kill_switches_scope_valid" CHECK (
  ("scope" = 'global' AND "host_id" IS NULL AND "user_id" IS NULL AND "engine" IS NULL) OR
  ("scope" = 'host' AND "host_id" IS NOT NULL AND "user_id" IS NULL AND "engine" IS NULL) OR
  ("scope" = 'user' AND "user_id" IS NOT NULL AND "host_id" IS NULL AND "engine" IS NULL) OR
  ("scope" = 'engine' AND "engine" IS NOT NULL AND "host_id" IS NULL AND "user_id" IS NULL)
);--> statement-breakpoint

-- 5. Signals only use valid directions.
ALTER TABLE "signals" ADD CONSTRAINT "signals_direction_valid" CHECK ("direction" IN ('BUY','SELL'));
