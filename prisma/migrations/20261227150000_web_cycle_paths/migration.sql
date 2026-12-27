-- AlterTable
ALTER TABLE "web_nearby_places" ADD COLUMN     "cycle_paths" JSONB NOT NULL DEFAULT '[]';

-- Places fetched before now have no cycle paths, and would go without them
-- until their next monthly refresh.
UPDATE "web_nearby_places" SET "refresh_after" = CURRENT_TIMESTAMP;
