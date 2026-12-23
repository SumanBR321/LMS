-- AlterTable
ALTER TABLE "Announcement" ADD COLUMN     "audienceId" UUID,
ADD COLUMN     "sendEmail" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sentAt" TIMESTAMPTZ;

-- Existing announcements must not be sent now
UPDATE "Announcement" SET "sentAt" = "createdAt";

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "announcementId" UUID,
ADD COLUMN     "emailAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "emailDueAt" TIMESTAMPTZ,
ADD COLUMN     "emailedAt" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "Order" DROP COLUMN "receiptNo",
ADD COLUMN     "number" SERIAL NOT NULL;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "title" TEXT;

UPDATE "OrderItem" i SET "title" = COALESCE(
  (SELECT c."title" FROM "Course" c WHERE i."itemType" = 'course' AND c."id" = i."itemId"),
  (SELECT b."title" FROM "Bundle" b WHERE i."itemType" = 'bundle' AND b."id" = i."itemId"),
  'Deleted ' || i."itemType"
);

ALTER TABLE "OrderItem" ALTER COLUMN "title" SET NOT NULL;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "announcementEmails" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "deletionRequestedAt" TIMESTAMPTZ;

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_emailDueAt_idx" ON "Notification"("emailDueAt");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_announcementId_userId_key" ON "Notification"("announcementId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_number_key" ON "Order"("number");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "Announcement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

