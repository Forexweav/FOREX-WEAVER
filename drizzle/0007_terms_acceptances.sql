CREATE TABLE IF NOT EXISTS "terms_acceptances" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "terms_version" varchar(40) NOT NULL,
  "source" varchar(32) NOT NULL,
  "accepted_at" timestamptz NOT NULL DEFAULT now(),
  "ip" varchar(64)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "terms_acceptances_user_idx" ON "terms_acceptances" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "terms_acceptances_version_idx" ON "terms_acceptances" ("terms_version");
