-- CreateEnum
CREATE TYPE "event_severity" AS ENUM ('info', 'warning', 'critical');

-- AlterTable
ALTER TABLE "device_components" ADD COLUMN     "humidity_alerted_at" TIMESTAMPTZ(6),
ADD COLUMN     "temperature_alerted_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "device_events" (
    "id" UUID NOT NULL,
    "component_id" UUID NOT NULL,
    "device_event_id" TEXT,
    "code" TEXT NOT NULL,
    "severity" "event_severity" NOT NULL,
    "payload" JSONB,
    "occurred_at" TIMESTAMPTZ(6),
    "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "device_events_received_at_id_idx" ON "device_events"("received_at" DESC, "id" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "device_events_component_id_device_event_id_key" ON "device_events"("component_id", "device_event_id");

-- AddForeignKey
ALTER TABLE "device_events" ADD CONSTRAINT "device_events_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "device_components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;



-- Hand-written, as in 20261201000000_add_heartbeat_and_telemetry: not expressible in schema.prisma.
-- The board's event_id (api-contracts.md section 4): 1 to 64 characters; null for server events.
ALTER TABLE "device_events" ADD CONSTRAINT "device_events_device_event_id_length_check" CHECK (char_length("device_event_id") BETWEEN 1 AND 64);
