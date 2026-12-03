-- JB-014: deregistering the SmartSafe keeps its row, components, keys, and history.
ALTER TABLE "smart_safes" ADD COLUMN "deregistered_at" TIMESTAMPTZ(6);

-- Hand-written, as in 20261130000000_add_device_registry: not expressible in schema.prisma.
-- One active SmartSafe per installation; deregistered rows stay as history
-- (docs/system-design/database.md, section 2.3).
DROP INDEX "smart_safes_single_row_key";
CREATE UNIQUE INDEX "smart_safes_active_row_key" ON "smart_safes" ((true)) WHERE "deregistered_at" IS NULL;
