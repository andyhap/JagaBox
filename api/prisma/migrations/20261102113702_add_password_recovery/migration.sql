-- CreateTable
CREATE TABLE "password_recovery_challenges" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "verified_at" TIMESTAMPTZ(6),
    "grant_hash" TEXT,
    "grant_expires_at" TIMESTAMPTZ(6),
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_recovery_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "password_recovery_challenges_grant_hash_key" ON "password_recovery_challenges"("grant_hash");

-- CreateIndex
CREATE INDEX "password_recovery_challenges_user_id_idx" ON "password_recovery_challenges"("user_id");

-- AddForeignKey
ALTER TABLE "password_recovery_challenges" ADD CONSTRAINT "password_recovery_challenges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
