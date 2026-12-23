-- AlterTable
ALTER TABLE "LiveSession" ADD COLUMN     "cancelledAt" TIMESTAMPTZ,
ADD COLUMN     "dayReminderAt" TIMESTAMPTZ,
ADD COLUMN     "hourReminderAt" TIMESTAMPTZ;

UPDATE "LiveSession" SET "cancelledAt" = now() WHERE "status" = 'cancelled';

ALTER TABLE "LiveSession" DROP COLUMN "hostId",
DROP COLUMN "status";

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'account';

UPDATE "Notification" SET "kind" = 'announcement' WHERE "announcementId" IS NOT NULL;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "sessionEmails" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX "LiveSession_startsAt_idx" ON "LiveSession"("startsAt");
