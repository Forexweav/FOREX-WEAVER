-- Keep new subscription rows on permanent free DEMO access by default.
ALTER TABLE "subscriptions" ALTER COLUMN "status" SET DEFAULT 'permanent';
