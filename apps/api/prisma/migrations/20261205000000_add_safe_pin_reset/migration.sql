-- CreateEnum
CREATE TYPE "safe_pin_mode" AS ENUM ('custom', 'firmware_default');

-- AlterTable
ALTER TABLE "safe_pins" ADD COLUMN     "mode" "safe_pin_mode" NOT NULL DEFAULT 'custom',
ALTER COLUMN "verifier_ciphertext" DROP NOT NULL,
ALTER COLUMN "verifier_key_id" DROP NOT NULL;

-- Hand-written (JB-013): a custom PIN always has its sealed verifier, and a reset to the
-- firmware PIN never keeps one, so the old verifier cannot be sent to the safe again.
ALTER TABLE "safe_pins" ADD CONSTRAINT "safe_pins_mode_verifier_check" CHECK (
  ("mode" = 'custom' AND "verifier_ciphertext" IS NOT NULL AND "verifier_key_id" IS NOT NULL)
  OR ("mode" = 'firmware_default' AND "verifier_ciphertext" IS NULL AND "verifier_key_id" IS NULL)
);
