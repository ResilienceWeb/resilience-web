-- DropIndex
DROP INDEX "listing_placements_web_id_idx";

-- CreateIndex
CREATE INDEX "listing_action_listingId_idx" ON "listing_action"("listingId");

-- CreateIndex
CREATE INDEX "listing_action_listingEditId_idx" ON "listing_action"("listingEditId");

-- CreateIndex
CREATE INDEX "listing_social_media_listingId_idx" ON "listing_social_media"("listingId");

-- CreateIndex
CREATE INDEX "listing_social_media_listingEditId_idx" ON "listing_social_media"("listingEditId");
