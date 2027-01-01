-- Phase 4: sign-in moves to Amazon Cognito.
--
-- Fresh start (agreed): existing accounts were created with our own
-- passwords or Firebase and have no Cognito identity, so they are removed,
-- with their videos, comments, reactions and subscriptions (ON DELETE CASCADE).
-- Their S3 files are not touched by SQL; see docs/RUNBOOK.md.
DELETE FROM "users";

-- Credentials now live in Cognito; the profile keeps the Cognito user id.
ALTER TABLE "users" DROP COLUMN "from_google",
DROP COLUMN "password",
ADD COLUMN     "cognito_sub" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "users_cognito_sub_key" ON "users"("cognito_sub");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
