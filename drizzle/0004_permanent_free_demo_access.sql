-- DEMO access is permanently free for every account.
-- Preserve subscription records for future LIVE billing decisions; LIVE remains locked.
UPDATE "subscriptions"
SET "status" = 'permanent',
    "trial_starts_at" = NULL,
    "trial_ends_at" = NULL,
    "updated_at" = now()
WHERE "status" IN ('trial', 'active', 'expired', 'cancelled');

ALTER TABLE "subscriptions" ALTER COLUMN "status" SET DEFAULT 'permanent';
