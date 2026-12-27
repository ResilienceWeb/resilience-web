-- CreateTable
CREATE TABLE "web_nearby_places" (
    "web_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "places" JSONB NOT NULL DEFAULT '[]',
    "refresh_after" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "web_nearby_places_pkey" PRIMARY KEY ("web_id")
);

-- AddForeignKey
ALTER TABLE "web_nearby_places" ADD CONSTRAINT "web_nearby_places_web_id_fkey" FOREIGN KEY ("web_id") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;
