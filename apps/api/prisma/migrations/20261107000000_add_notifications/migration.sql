-- CreateEnum
CREATE TYPE "notification_delivery_status" AS ENUM ('pending', 'delivered', 'failed');

-- CreateTable
CREATE TABLE "notification_destinations" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "chat_id" TEXT NOT NULL,
    "bot_token_ciphertext" TEXT NOT NULL,
    "bot_token_key_id" TEXT NOT NULL,
    "bot_token_hint" TEXT NOT NULL,
    "bot_username" TEXT,
    "updated_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "notification_destinations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_routes" (
    "category" TEXT NOT NULL,
    "telegram_enabled" BOOLEAN NOT NULL,
    "updated_by_user_id" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "notification_routes_pkey" PRIMARY KEY ("category")
);

-- CreateTable
CREATE TABLE "notification_deliveries" (
    "id" UUID NOT NULL,
    "category" TEXT NOT NULL,
    "status" "notification_delivery_status" NOT NULL DEFAULT 'pending',
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "next_attempt_at" TIMESTAMPTZ(6),
    "error_code" TEXT,
    "detail" TEXT,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(6),

    CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notification_destinations_updated_by_user_id_idx" ON "notification_destinations"("updated_by_user_id");

-- CreateIndex
CREATE INDEX "notification_routes_updated_by_user_id_idx" ON "notification_routes"("updated_by_user_id");

-- CreateIndex
CREATE INDEX "notification_deliveries_created_at_id_idx" ON "notification_deliveries"("created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "notification_deliveries_status_next_attempt_at_idx" ON "notification_deliveries"("status", "next_attempt_at");

-- AddForeignKey
ALTER TABLE "notification_destinations" ADD CONSTRAINT "notification_destinations_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_routes" ADD CONSTRAINT "notification_routes_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- One Telegram bot and one group per installation (docs/system-design/database.md, section 2.8).
ALTER TABLE "notification_destinations" ADD CONSTRAINT "notification_destinations_single_row" CHECK ("id" = 1);
