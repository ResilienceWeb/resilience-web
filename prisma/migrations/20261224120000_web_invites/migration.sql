-- CreateTable
CREATE TABLE "web_invites" (
    "id" SERIAL NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "email" TEXT NOT NULL,
    "web_id" INTEGER NOT NULL,
    "role" "WebRole" NOT NULL DEFAULT 'EDITOR',
    "invited_by_id" TEXT,

    CONSTRAINT "web_invites_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "web_invites_web_id_idx" ON "web_invites"("web_id");

-- CreateIndex
CREATE UNIQUE INDEX "web_invites_email_web_id_key" ON "web_invites"("email", "web_id");

-- AddForeignKey
ALTER TABLE "web_invites" ADD CONSTRAINT "web_invites_web_id_fkey" FOREIGN KEY ("web_id") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "web_invites" ADD CONSTRAINT "web_invites_invited_by_id_fkey" FOREIGN KEY ("invited_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Inviting someone used to create their account up front. Turn the invites
-- nobody has taken up into rows here, and delete the accounts made for them.
-- Signing in verifies the address, so an unverified user has never done so; the
-- other checks leave alone any account with something attached to it.
CREATE TEMP TABLE "unused_invited_users" AS
SELECT u."id", u."email"
FROM "users" u
WHERE u."email_verified" = false
  AND u."email" IS NOT NULL
  AND u."last_signed_in_at" IS NULL
  AND u."role" = 'user'
  AND u."banned" = false
  AND NOT EXISTS (SELECT 1 FROM "sessions" x WHERE x."user_id" = u."id")
  AND NOT EXISTS (SELECT 1 FROM "accounts" x WHERE x."user_id" = u."id")
  AND NOT EXISTS (SELECT 1 FROM "listings" x WHERE x."proposerId" = u."id")
  AND NOT EXISTS (SELECT 1 FROM "listing_edits" x WHERE x."userId" = u."id")
  AND NOT EXISTS (SELECT 1 FROM "listing_reports" x WHERE x."closed_by_id" = u."id")
  AND NOT EXISTS (SELECT 1 FROM "notifications" x WHERE x."created_by_id" = u."id")
  AND NOT EXISTS (SELECT 1 FROM "notification_receipts" x WHERE x."user_id" = u."id")
  AND NOT EXISTS (SELECT 1 FROM "user_capabilities" x WHERE x."user_id" = u."id");

INSERT INTO "web_invites" ("email", "web_id", "role", "created_at", "updated_at")
SELECT LOWER(a."user_email"), a."web_id", a."role", a."created_at", a."updated_at"
FROM "web_access" a
JOIN "unused_invited_users" u ON u."email" = a."user_email"
ON CONFLICT DO NOTHING;

DELETE FROM "web_access" a
USING "unused_invited_users" u
WHERE a."user_email" = u."email";

DELETE FROM "users" x
USING "unused_invited_users" u
WHERE x."id" = u."id";

DROP TABLE "unused_invited_users";
