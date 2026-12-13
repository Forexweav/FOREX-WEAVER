CREATE TYPE "public"."rule_set_status" AS ENUM('draft', 'approved', 'retired');--> statement-breakpoint
CREATE TYPE "public"."signal_state" AS ENUM('armed', 'swept', 'choch', 'entry_zone', 'expired', 'invalidated');--> statement-breakpoint
CREATE TABLE "kill_switches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scope" varchar(10) NOT NULL,
	"host_id" uuid,
	"user_id" uuid,
	"engine" "engine",
	"reason" varchar(300) NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cleared_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "rule_set_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"engine" "engine" NOT NULL,
	"name" varchar(80) NOT NULL,
	"version" integer NOT NULL,
	"status" "rule_set_status" DEFAULT 'draft' NOT NULL,
	"definition" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"approved_by_user_id" uuid,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "signals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"mt5_account_id" uuid,
	"engine" "engine" NOT NULL,
	"rule_set_version_id" uuid,
	"symbol" varchar(40) NOT NULL,
	"direction" varchar(4) NOT NULL,
	"state" "signal_state" NOT NULL,
	"setup_key" varchar(120) NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"detected_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "terminal_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"host_id" uuid NOT NULL,
	"mt5_account_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trading_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"host_id" uuid,
	"kind" varchar(60) NOT NULL,
	"message" varchar(500) NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "worker_heartbeats" (
	"host_id" uuid PRIMARY KEY NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "worker_hosts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(80) NOT NULL,
	"secret_ciphertext" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"last_seen_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "worker_nonces" (
	"host_id" uuid NOT NULL,
	"nonce" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "kill_switches" ADD CONSTRAINT "kill_switches_host_id_worker_hosts_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."worker_hosts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kill_switches" ADD CONSTRAINT "kill_switches_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kill_switches" ADD CONSTRAINT "kill_switches_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rule_set_versions" ADD CONSTRAINT "rule_set_versions_approved_by_user_id_users_id_fk" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signals" ADD CONSTRAINT "signals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signals" ADD CONSTRAINT "signals_mt5_account_id_mt5_accounts_id_fk" FOREIGN KEY ("mt5_account_id") REFERENCES "public"."mt5_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signals" ADD CONSTRAINT "signals_rule_set_version_id_rule_set_versions_id_fk" FOREIGN KEY ("rule_set_version_id") REFERENCES "public"."rule_set_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "terminal_assignments" ADD CONSTRAINT "terminal_assignments_host_id_worker_hosts_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."worker_hosts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "terminal_assignments" ADD CONSTRAINT "terminal_assignments_mt5_account_id_mt5_accounts_id_fk" FOREIGN KEY ("mt5_account_id") REFERENCES "public"."mt5_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trading_events" ADD CONSTRAINT "trading_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trading_events" ADD CONSTRAINT "trading_events_host_id_worker_hosts_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."worker_hosts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worker_heartbeats" ADD CONSTRAINT "worker_heartbeats_host_id_worker_hosts_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."worker_hosts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worker_nonces" ADD CONSTRAINT "worker_nonces_host_id_worker_hosts_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."worker_hosts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "kill_switches_active_idx" ON "kill_switches" USING btree ("active","scope");--> statement-breakpoint
CREATE UNIQUE INDEX "rule_set_versions_uq" ON "rule_set_versions" USING btree ("engine","name","version");--> statement-breakpoint
CREATE UNIQUE INDEX "signals_setup_key_uq" ON "signals" USING btree ("user_id","setup_key","state");--> statement-breakpoint
CREATE INDEX "signals_user_idx" ON "signals" USING btree ("user_id","detected_at");--> statement-breakpoint
CREATE UNIQUE INDEX "terminal_assignments_account_uq" ON "terminal_assignments" USING btree ("mt5_account_id");--> statement-breakpoint
CREATE INDEX "terminal_assignments_host_idx" ON "terminal_assignments" USING btree ("host_id");--> statement-breakpoint
CREATE INDEX "trading_events_user_idx" ON "trading_events" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "worker_hosts_name_uq" ON "worker_hosts" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "worker_nonces_pk" ON "worker_nonces" USING btree ("host_id","nonce");--> statement-breakpoint
CREATE INDEX "worker_nonces_created_idx" ON "worker_nonces" USING btree ("created_at");