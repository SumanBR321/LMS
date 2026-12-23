-- DropForeignKey
ALTER TABLE "AttemptAnswer" DROP CONSTRAINT "AttemptAnswer_attemptId_fkey";

-- DropForeignKey
ALTER TABLE "Question" DROP CONSTRAINT "Question_quizId_fkey";

-- DropForeignKey
ALTER TABLE "QuestionOption" DROP CONSTRAINT "QuestionOption_questionId_fkey";

-- AlterTable
ALTER TABLE "Quiz" DROP COLUMN "courseId",
DROP COLUMN "title",
ADD COLUMN     "lessonId" UUID NOT NULL,
ADD COLUMN     "maxAttempts" INTEGER,
ADD COLUMN     "questions" JSONB NOT NULL,
ADD COLUMN     "updatedAt" TIMESTAMPTZ NOT NULL,
ALTER COLUMN "durationMin" DROP NOT NULL,
ALTER COLUMN "durationMin" DROP DEFAULT;

-- AlterTable
ALTER TABLE "QuizAttempt" DROP COLUMN "createdAt",
ADD COLUMN     "answers" JSONB NOT NULL,
ADD COLUMN     "correctCount" INTEGER,
ADD COLUMN     "expiresAt" TIMESTAMPTZ,
ADD COLUMN     "passed" BOOLEAN,
ADD COLUMN     "passingPct" INTEGER NOT NULL,
ADD COLUMN     "questions" JSONB NOT NULL,
ADD COLUMN     "startedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- DropTable
DROP TABLE "AttemptAnswer";

-- DropTable
DROP TABLE "Question";

-- DropTable
DROP TABLE "QuestionOption";

-- CreateIndex
CREATE UNIQUE INDEX "Quiz_lessonId_key" ON "Quiz"("lessonId");

-- CreateIndex
CREATE INDEX "QuizAttempt_userId_quizId_idx" ON "QuizAttempt"("userId", "quizId");

-- AddForeignKey
ALTER TABLE "Quiz" ADD CONSTRAINT "Quiz_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
