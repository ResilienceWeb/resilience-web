-- AlterTable
ALTER TABLE "Location" ADD COLUMN "deletion_scheduled_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "users" ADD COLUMN "last_signed_in_at" TIMESTAMP(3);

-- Backfill from the sessions that still exist, so existing teams aren't treated
-- as never having signed in
UPDATE "users" AS u
SET "last_signed_in_at" = s.last_used
FROM (
  SELECT "user_id", MAX("updated_at") AS last_used
  FROM "sessions"
  WHERE "impersonatedBy" IS NULL
  GROUP BY "user_id"
) AS s
WHERE u."id" = s."user_id";
