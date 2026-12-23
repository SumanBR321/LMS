-- AlterTable
ALTER TABLE "Assignment" DROP COLUMN "courseId",
DROP COLUMN "dueDate",
DROP COLUMN "title",
ADD COLUMN     "dueDays" INTEGER,
ADD COLUMN     "lessonId" UUID NOT NULL,
ADD COLUMN     "maxScore" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "passingScore" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "updatedAt" TIMESTAMPTZ NOT NULL;

-- AlterTable
ALTER TABLE "Submission" DROP COLUMN "fileKey",
DROP COLUMN "grade",
DROP COLUMN "gradedBy",
DROP COLUMN "status",
DROP COLUMN "textBody",
ADD COLUMN     "maxScore" INTEGER,
ADD COLUMN     "passed" BOOLEAN,
ADD COLUMN     "score" INTEGER,
ADD COLUMN     "submittedAt" TIMESTAMPTZ,
ADD COLUMN     "text" TEXT NOT NULL,
ADD COLUMN     "updatedAt" TIMESTAMPTZ NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Assignment_lessonId_key" ON "Assignment"("lessonId");

-- CreateIndex
CREATE INDEX "Submission_userId_assignmentId_idx" ON "Submission"("userId", "assignmentId");

-- CreateIndex
CREATE INDEX "Submission_submittedAt_idx" ON "Submission"("submittedAt");

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
