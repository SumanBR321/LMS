-- AlterTable
ALTER TABLE "Coupon" ADD COLUMN     "itemIds" UUID[] DEFAULT ARRAY[]::UUID[];

-- CreateIndex
CREATE INDEX "Order_couponId_idx" ON "Order"("couponId");
