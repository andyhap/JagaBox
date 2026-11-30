-- CreateEnum
CREATE TYPE "alarm_reason" AS ENUM ('door_forced', 'shock', 'access_failed');

-- CreateEnum
CREATE TYPE "notification_kind" AS ENUM ('message', 'photo');

-- AlterTable
ALTER TABLE "notification_deliveries" ADD COLUMN     "evidence_id" UUID,
ADD COLUMN     "kind" "notification_kind" NOT NULL DEFAULT 'message';

-- AlterTable
ALTER TABLE "device_events" ADD COLUMN     "evidence_due_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "evidence_photos" (
    "id" UUID NOT NULL,
    "component_id" UUID NOT NULL,
    "event_id" UUID,
    "reason" "alarm_reason" NOT NULL,
    "capture_id" TEXT NOT NULL,
    "sequence" SMALLINT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "byte_size" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "width" SMALLINT NOT NULL,
    "height" SMALLINT NOT NULL,
    "captured_at" TIMESTAMPTZ(6),
    "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "evidence_photos_storage_key_key" ON "evidence_photos"("storage_key");

-- CreateIndex
CREATE INDEX "evidence_photos_received_at_id_idx" ON "evidence_photos"("received_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "evidence_photos_event_id_idx" ON "evidence_photos"("event_id");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_photos_component_id_capture_id_sequence_key" ON "evidence_photos"("component_id", "capture_id", "sequence");

-- CreateIndex
CREATE INDEX "notification_deliveries_evidence_id_idx" ON "notification_deliveries"("evidence_id");

-- AddForeignKey
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_evidence_id_fkey" FOREIGN KEY ("evidence_id") REFERENCES "evidence_photos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_photos" ADD CONSTRAINT "evidence_photos_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "device_components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_photos" ADD CONSTRAINT "evidence_photos_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "device_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;



-- Hand-written, as in 20261202000000_add_device_events: not expressible in schema.prisma.
-- The camera's capture_id (api-contracts.md section 4): 1 to 64 characters.
ALTER TABLE "evidence_photos" ADD CONSTRAINT "evidence_photos_capture_id_length_check" CHECK (char_length("capture_id") BETWEEN 1 AND 64);
-- At most 3 photos per alarm (device-communication.md section 6).
ALTER TABLE "evidence_photos" ADD CONSTRAINT "evidence_photos_sequence_check" CHECK ("sequence" BETWEEN 1 AND 3);
-- 300 KB per photo, the starting limit (device-communication.md section 6).
ALTER TABLE "evidence_photos" ADD CONSTRAINT "evidence_photos_byte_size_check" CHECK ("byte_size" BETWEEN 1 AND 307200);
ALTER TABLE "evidence_photos" ADD CONSTRAINT "evidence_photos_sha256_check" CHECK ("sha256" ~ '^[0-9a-f]{64}$');
ALTER TABLE "evidence_photos" ADD CONSTRAINT "evidence_photos_dimensions_check" CHECK ("width" BETWEEN 1 AND 4096 AND "height" BETWEEN 1 AND 4096);
-- Made by the server only: <yyyy>/<mm>/<id>.jpg under EVIDENCE_DIR, never a client name.
ALTER TABLE "evidence_photos" ADD CONSTRAINT "evidence_photos_storage_key_check" CHECK ("storage_key" ~ '^[0-9]{4}/[0-9]{2}/[0-9a-f-]{36}\.jpg$');
-- A photo row always names its photo when queued.
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_photo_check" CHECK ("kind" = 'photo' OR "evidence_id" IS NULL);
-- The photo-check sweep reads only alarm events still waiting for a photo.
CREATE INDEX "device_events_evidence_due_at_idx" ON "device_events"("evidence_due_at") WHERE "evidence_due_at" IS NOT NULL;
