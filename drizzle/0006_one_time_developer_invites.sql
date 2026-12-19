ALTER TABLE "developer_slots" ADD COLUMN "invited_email" varchar(254);
--> statement-breakpoint
ALTER TABLE "developer_slots" ADD COLUMN "invite_token_hash" varchar(64);
--> statement-breakpoint
ALTER TABLE "developer_slots" ADD COLUMN "invite_expires_at" timestamp with time zone;
--> statement-breakpoint
CREATE UNIQUE INDEX "developer_slots_invite_token_hash_uq" ON "developer_slots" ("invite_token_hash");