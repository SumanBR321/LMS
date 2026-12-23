-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "link" TEXT,
ADD COLUMN     "linkLabel" TEXT;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "courseIds" UUID[] DEFAULT ARRAY[]::UUID[];

-- Orders made before this change open what they would have opened until now
UPDATE "OrderItem" i SET "courseIds" = CASE
  WHEN i."itemType" = 'course' THEN ARRAY[i."itemId"]
  ELSE ARRAY(SELECT bc."courseId" FROM "BundleCourse" bc WHERE bc."bundleId" = i."itemId")
END;
