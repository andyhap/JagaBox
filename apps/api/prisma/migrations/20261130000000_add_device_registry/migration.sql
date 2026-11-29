-- CreateEnum
CREATE TYPE "device_component_kind" AS ENUM ('esp32', 'esp32_cam');

-- CreateTable
CREATE TABLE "smart_safes" (
    "id" UUID NOT NULL,
    "number" SERIAL NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'SmartSafe',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "smart_safes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_components" (
    "id" UUID NOT NULL,
    "smart_safe_id" UUID NOT NULL,
    "kind" "device_component_kind" NOT NULL,
    "last_seen_at" TIMESTAMPTZ(6),
    "firmware_version" TEXT,
    "rssi_dbm" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_keys" (
    "id" UUID NOT NULL,
    "component_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),

    CONSTRAINT "device_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "smart_safes_number_key" ON "smart_safes"("number");

-- CreateIndex
CREATE UNIQUE INDEX "device_components_smart_safe_id_kind_key" ON "device_components"("smart_safe_id", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "device_keys_token_hash_key" ON "device_keys"("token_hash");

-- CreateIndex
CREATE INDEX "device_keys_component_id_idx" ON "device_keys"("component_id");

-- AddForeignKey
ALTER TABLE "device_components" ADD CONSTRAINT "device_components_smart_safe_id_fkey" FOREIGN KEY ("smart_safe_id") REFERENCES "smart_safes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_keys" ADD CONSTRAINT "device_keys_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "device_components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Hand-written, as in 20261102000000_create_accounts: not expressible in schema.prisma.
-- One SmartSafe per installation (docs/system-design/database.md, section 2.3).
CREATE UNIQUE INDEX "smart_safes_single_row_key" ON "smart_safes" ((true));

-- The Device ID has 4 digits: JB-SAFE-0001 to JB-SAFE-9999.
ALTER TABLE "smart_safes" ADD CONSTRAINT "smart_safes_number_range_check" CHECK ("number" BETWEEN 1 AND 9999);

-- At most one active Device Key per component. Replacing a board is revoke, then create.
CREATE UNIQUE INDEX "device_keys_active_component_key" ON "device_keys"("component_id") WHERE "revoked_at" IS NULL;
