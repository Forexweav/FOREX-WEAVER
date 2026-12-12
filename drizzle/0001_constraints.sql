ALTER TABLE "feedback" ADD CONSTRAINT "feedback_rating_range" CHECK ("rating" BETWEEN 1 AND 5);--> statement-breakpoint
ALTER TABLE "developer_slots" ADD CONSTRAINT "developer_slots_max_five" CHECK ("slot" BETWEEN 1 AND 5);--> statement-breakpoint
ALTER TABLE "affiliate_plans" ADD CONSTRAINT "affiliate_plans_bps_range" CHECK ("commission_bps" BETWEEN 0 AND 10000);--> statement-breakpoint
CREATE UNIQUE INDEX "affiliate_plans_one_active" ON "affiliate_plans" ((true)) WHERE "active";--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_no_self" CHECK ("referrer_user_id" <> "referred_user_id");--> statement-breakpoint
INSERT INTO "developer_slots" ("slot") VALUES (1),(2),(3),(4),(5);
