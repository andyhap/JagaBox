-- CreateEnum
CREATE TYPE "device_connectivity" AS ENUM ('not_connected', 'online', 'offline');

-- CreateEnum
CREATE TYPE "door_state" AS ENUM ('open', 'closed');

-- CreateEnum
CREATE TYPE "lock_state" AS ENUM ('locked', 'unlocked');

-- AlterTable
ALTER TABLE "device_components" ADD COLUMN     "connectivity" "device_connectivity" NOT NULL DEFAULT 'not_connected';

-- CreateTable
CREATE TABLE "telemetry_readings" (
    "id" UUID NOT NULL,
    "component_id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(6),
    "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "temperature_c" DOUBLE PRECISION,
    "humidity_pct" DOUBLE PRECISION,
    "door_state" "door_state" NOT NULL,
    "lock_state" "lock_state" NOT NULL,

    CONSTRAINT "telemetry_readings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "telemetry_readings_component_id_received_at_idx" ON "telemetry_readings"("component_id", "received_at" DESC);

-- CreateIndex
CREATE INDEX "telemetry_readings_received_at_idx" ON "telemetry_readings"("received_at");

-- AddForeignKey
ALTER TABLE "telemetry_readings" ADD CONSTRAINT "telemetry_readings_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "device_components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Hand-written, as in 20261130000000_add_device_registry: not expressible in schema.prisma.
-- SHT31 operating range (architecture.md section 5) and relative humidity.
ALTER TABLE "telemetry_readings" ADD CONSTRAINT "telemetry_readings_temperature_c_range_check" CHECK ("temperature_c" BETWEEN -40 AND 125);
ALTER TABLE "telemetry_readings" ADD CONSTRAINT "telemetry_readings_humidity_pct_range_check" CHECK ("humidity_pct" BETWEEN 0 AND 100);

-- Wi-Fi RSSI and a bounded firmware version, filled by the heartbeat.
ALTER TABLE "device_components" ADD CONSTRAINT "device_components_rssi_dbm_range_check" CHECK ("rssi_dbm" BETWEEN -127 AND 0);
ALTER TABLE "device_components" ADD CONSTRAINT "device_components_firmware_version_length_check" CHECK (char_length("firmware_version") BETWEEN 1 AND 32);
