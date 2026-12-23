import type { Quiz, QuizAttempt } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../middleware/error.js';
import { completeLesson } from './enrollment.service.js';

/**
 * Quizzes. The server keeps the time and works out the score. Right answers leave it only after an
 * attempt is finished, and only when the learner cannot use them for another try.
 */

const text = (max: number) => z.string().trim().min(1).max(max);

export const questionsSchema = z
  .array(
    z
      .object({
        prompt: text(1000),
        options: z.array(text(300)).min(2).max(8),
        correct: z.number().int().min(0),
        explanation: z
          .string()
          .trim()
          .max(1000)
          .nullable()
          .transform((v) => v || null),
      })
      .strict()
      .refine((q) => q.correct < q.options.length, 'Mark the right answer of every question')
      .refine((q) => new Set(q.options).size === q.options.length, 'Two answers are the same'),
  )
  .min(1)
  .max(100);

type Questions = z.infer<typeof questionsSchema>;
type Answers = (number | null)[];

/** One entry per question. Anything else is not an answer to this quiz. */
function parseAnswers(raw: unknown, questions: Questions): Answers {
  const answers = z
    .object({ answers: z.array(z.number().int().min(0).nullable()).max(100) })
    .strict()
    .parse(raw).answers;
  const fits =
    answers.length === questions.length &&
    answers.every((a, i) => a === null || a < questions[i]!.options.length);
  if (!fits) throw new AppError(400, 'INVALID_ANSWERS', 'These answers do not belong to this quiz');
  return answers;
}

/** Answers that were on their way when the time ran out still count. */
const GRACE_MS = 20_000;
const isOver = (a: QuizAttempt) =>
  a.expiresAt !== null && a.expiresAt.getTime() + GRACE_MS < Date.now();

/** Scores an attempt and closes it. Safe to call twice: only the first call counts. */
async function finish(attempt: QuizAttempt, answers: Answers, at: Date): Promise<QuizAttempt> {
  const questions = attempt.questions as Questions;
  const correctCount = questions.filter((q, i) => q.correct === answers[i]).length;
  // Rounded down, so nobody passes by rounding.
  const scorePct = Math.floor((correctCount / questions.length) * 100);
  const passed = correctCount * 100 >= attempt.passingPct * questions.length;
  await prisma.quizAttempt.updateMany({
    where: { id: attempt.id, submittedAt: null },
    data: { answers, correctCount, scorePct, passed, submittedAt: at },
  });
  const finished = await prisma.quizAttempt.findUniqueOrThrow({
    where: { id: attempt.id },
    include: { quiz: { select: { lesson: { select: { id: true, module: true } } } } },
  });
  if (finished.passed) {
    const { id, module } = finished.quiz.lesson;
    await completeLesson(finished.userId, id, module.courseId);
  }
  return finished;
}

/** Closes attempts whose time ran out while the learner was away, with the answers saved so far. */
async function finishOverdue(userId: string, quizIds: string[]): Promise<void> {
  const open = await prisma.quizAttempt.findMany({
    where: { userId, quizId: { in: quizIds }, submittedAt: null, expiresAt: { not: null } },
  });
  for (const attempt of open.filter(isOver)) {
    await finish(attempt, attempt.answers as Answers, attempt.expiresAt!);
  }
}

const attemptsLeft = (quiz: Pick<Quiz, 'maxAttempts'>, used: number) =>
  quiz.maxAttempts === null ? null : Math.max(0, quiz.maxAttempts - used);

/** What learners see before they start, by quiz id. */
export async function getOverviews(userId: string, quizzes: Quiz[]) {
  const quizIds = quizzes.map((q) => q.id);
  await finishOverdue(userId, quizIds);
  const attempts = await prisma.quizAttempt.findMany({
    where: { userId, quizId: { in: quizIds } },
    orderBy: { startedAt: 'desc' },
    select: { id: true, quizId: true, submittedAt: true, scorePct: true, passed: true },
  });
  return new Map(
    quizzes.map((quiz) => {
      const own = attempts.filter((a) => a.quizId === quiz.id);
      const finished = own.filter((a) => a.submittedAt !== null);
      return [
        quiz.id,
        {
          questionCount: (quiz.questions as Questions).length,
          passingPct: quiz.passingPct,
          durationMin: quiz.durationMin,
          maxAttempts: quiz.maxAttempts,
          attemptsLeft: attemptsLeft(quiz, finished.length),
          inProgress: own.length > finished.length,
          passed: finished.some((a) => a.passed),
          attempts: finished.map(({ quizId: _q, ...a }) => a),
        },
      ];
    }),
  );
}

/** Starts an attempt, or returns the open one. */
export async function startAttempt(userId: string, quiz: Quiz): Promise<QuizAttempt> {
  await finishOverdue(userId, [quiz.id]);
  return prisma.$transaction(async (tx) => {
    // Two clicks at once: the second one waits here, then finds the first one's attempt.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quiz ${userId} ${quiz.id}`}))`;
    const where = { userId, quizId: quiz.id };
    const open = await tx.quizAttempt.findFirst({ where: { ...where, submittedAt: null } });
    if (open) return open;
    if (attemptsLeft(quiz, await tx.quizAttempt.count({ where })) === 0) {
      throw new AppError(409, 'NO_ATTEMPTS_LEFT', 'You have used all attempts for this quiz');
    }
    const questions = quiz.questions as Questions;
    return tx.quizAttempt.create({
      data: {
        ...where,
        questions,
        answers: questions.map(() => null),
        passingPct: quiz.passingPct,
        expiresAt: quiz.durationMin ? new Date(Date.now() + quiz.durationMin * 60_000) : null,
      },
    });
  });
}

export async function findAttempt(userId: string, rawId: unknown): Promise<QuizAttempt> {
  const attempt = await prisma.quizAttempt.findFirst({
    where: { id: z.string().uuid().parse(rawId), userId },
  });
  if (!attempt) throw new AppError(404, 'ATTEMPT_NOT_FOUND', 'Attempt not found');
  if (attempt.submittedAt || !isOver(attempt)) return attempt;
  return finish(attempt, attempt.answers as Answers, attempt.expiresAt!);
}

/** Keeps what was chosen so far, so a closed browser loses nothing. */
export async function saveAnswers(attempt: QuizAttempt, body: unknown): Promise<void> {
  const answers = parseAnswers(body, attempt.questions as Questions);
  const saved = await prisma.quizAttempt.updateMany({
    where: { id: attempt.id, submittedAt: null },
    data: { answers },
  });
  if (saved.count === 0) {
    throw new AppError(409, 'ATTEMPT_FINISHED', 'This attempt has already been handed in');
  }
}

/** Hands an attempt in. A second hand-in changes nothing and gets the same result. */
export async function submitAttempt(attempt: QuizAttempt, body: unknown): Promise<QuizAttempt> {
  const answers = parseAnswers(body, attempt.questions as Questions);
  return attempt.submittedAt ? attempt : finish(attempt, answers, new Date());
}

/** What the learner may see of an attempt. */
export async function toLearnerView(attempt: QuizAttempt) {
  const questions = attempt.questions as Questions;
  const answers = attempt.answers as Answers;
  if (!attempt.submittedAt) {
    return {
      id: attempt.id,
      finished: false,
      secondsLeft:
        attempt.expiresAt &&
        Math.max(0, Math.round((attempt.expiresAt.getTime() - Date.now()) / 1000)),
      answers,
      questions: questions.map(({ prompt, options }) => ({ prompt, options })),
    };
  }
  const { userId, quizId } = attempt;
  const [quiz, passed, used] = await Promise.all([
    prisma.quiz.findUniqueOrThrow({ where: { id: quizId } }),
    prisma.quizAttempt.count({ where: { userId, quizId, passed: true } }),
    prisma.quizAttempt.count({ where: { userId, quizId } }),
  ]);
  const showAnswers = passed > 0 || attemptsLeft(quiz, used) === 0;
  return {
    id: attempt.id,
    finished: true,
    scorePct: attempt.scorePct,
    correctCount: attempt.correctCount,
    passed: attempt.passed,
    passingPct: attempt.passingPct,
    submittedAt: attempt.submittedAt,
    questions: questions.map((q, i) => ({
      prompt: q.prompt,
      options: q.options,
      chosen: answers[i] ?? null,
      right: q.correct === answers[i],
      correct: showAnswers ? q.correct : null,
      explanation: showAnswers ? q.explanation : null,
    })),
  };
}

/** A quiz lesson is completed by passing, not by clicking. Without questions, nothing blocks it. */
export async function assertQuizPassed(userId: string, lessonId: string): Promise<void> {
  const quiz = await prisma.quiz.findFirst({
    where: { lessonId, lesson: { type: 'quiz' } },
    select: { attempts: { where: { userId, passed: true }, take: 1, select: { id: true } } },
  });
  if (quiz && quiz.attempts.length === 0) {
    throw new AppError(409, 'QUIZ_NOT_PASSED', 'Pass the quiz to complete this lesson');
  }
}
