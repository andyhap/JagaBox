-- CreateEnum
CREATE TYPE "safe_pin_algorithm" AS ENUM ('sha256');

-- AlterTable
ALTER TABLE "device_components" ADD COLUMN     "applied_config_version" INTEGER,
ADD COLUMN     "config_applied_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "safe_pins" (
    "smart_safe_id" UUID NOT NULL,
    "config_version" INTEGER NOT NULL,
    "algorithm" "safe_pin_algorithm" NOT NULL DEFAULT 'sha256',
    "verifier_ciphertext" TEXT NOT NULL,
    "verifier_key_id" TEXT NOT NULL,
    "set_by_user_id" UUID NOT NULL,
    "set_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "safe_pins_pkey" PRIMARY KEY ("smart_safe_id")
);

-- CreateIndex
CREATE INDEX "safe_pins_set_by_user_id_idx" ON "safe_pins"("set_by_user_id");

-- AddForeignKey
ALTER TABLE "safe_pins" ADD CONSTRAINT "safe_pins_smart_safe_id_fkey" FOREIGN KEY ("smart_safe_id") REFERENCES "smart_safes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safe_pins" ADD CONSTRAINT "safe_pins_set_by_user_id_fkey" FOREIGN KEY ("set_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;




-- Hand-written, as in 20261203000000_add_evidence_photos: not expressible in schema.prisma.
-- The version starts at 1 with the first PIN; 0 in the heartbeat answer means "no PIN set".
ALTER TABLE "safe_pins" ADD CONSTRAINT "safe_pins_config_version_check" CHECK ("config_version" BETWEEN 1 AND 2147483647);
-- The secret-box key id: the first 16 hex characters of SHA-256 of the key, as bot_token_key_id.
ALTER TABLE "safe_pins" ADD CONSTRAINT "safe_pins_verifier_key_id_check" CHECK ("verifier_key_id" ~ '^[0-9a-f]{16}$');
-- Same range as the heartbeat field (api-contracts.md section 4.1).
ALTER TABLE "device_components" ADD CONSTRAINT "device_components_applied_config_version_check" CHECK ("applied_config_version" BETWEEN 0 AND 2147483647);
