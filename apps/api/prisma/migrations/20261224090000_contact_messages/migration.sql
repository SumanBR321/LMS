-- AlterTable
ALTER TABLE "ContactMessage" DROP COLUMN "ip",
ADD COLUMN     "handledAt" TIMESTAMPTZ,
ADD COLUMN     "topic" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "ContactMessage_createdAt_idx" ON "ContactMessage"("createdAt");
