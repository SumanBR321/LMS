-- AlterTable
ALTER TABLE "WebhookEvent" ADD COLUMN     "handledAt" TIMESTAMPTZ;

-- CreateTable
CREATE TABLE "PriceChange" (
    "id" UUID NOT NULL,
    "courseId" UUID,
    "bundleId" UUID,
    "pricePaise" BIGINT NOT NULL,
    "compareAtPaise" BIGINT,
    "startsAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PriceChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PriceChange_startsAt_idx" ON "PriceChange"("startsAt");

-- AddForeignKey
ALTER TABLE "PriceChange" ADD CONSTRAINT "PriceChange_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceChange" ADD CONSTRAINT "PriceChange_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "Bundle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
