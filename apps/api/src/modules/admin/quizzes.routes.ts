import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { questionsSchema } from '../learning/quiz.service.js';
import { audit } from './audit.js';
import { id } from './fields.js';

/** The questions of quiz lessons. Mounted under the admin router. */
export const adminQuizzesRouter = Router();
adminQuizzesRouter.use(requireCsrf);

const quizSchema = z
  .object({
    passingPct: z.number().int().min(1).max(100),
    durationMin: z.number().int().min(1).max(600).nullable(),
    maxAttempts: z.number().int().min(1).max(100).nullable(),
    questions: questionsSchema,
  })
  .strict();

async function findQuizLesson(tx: Prisma.TransactionClient, rawId: unknown) {
  const lesson = await tx.lesson.findFirst({
    where: { id: id.parse(rawId), type: 'quiz', module: { course: { deletedAt: null } } },
    select: {
      id: true,
      title: true,
      quiz: true,
      module: { select: { course: { select: { id: true, title: true } } } },
    },
  });
  if (!lesson) throw new AppError(404, 'QUIZ_NOT_FOUND', 'Quiz lesson not found');
  return lesson;
}

adminQuizzesRouter.get('/lessons/:id/quiz', async (req, res, next) => {
  try {
    const { quiz, module, ...lesson } = await findQuizLesson(prisma, req.params.id);
    const where = { quizId: quiz?.id, submittedAt: { not: null } };
    const [attempts, learners, passed] = quiz
      ? await Promise.all([
          prisma.quizAttempt.count({ where }),
          prisma.quizAttempt.groupBy({ by: ['userId'], where }),
          prisma.quizAttempt.groupBy({ by: ['userId'], where: { ...where, passed: true } }),
        ])
      : [0, [], []];
    res.status(200).json({
      lesson: { ...lesson, courseId: module.course.id, courseTitle: module.course.title },
      quiz: quiz && {
        passingPct: quiz.passingPct,
        durationMin: quiz.durationMin,
        maxAttempts: quiz.maxAttempts,
        questions: quiz.questions,
      },
      results: { attempts, learners: learners.length, passed: passed.length },
    });
  } catch (err) {
    next(err);
  }
});

/** Saves the whole quiz. Attempts that were already started keep their own questions. */
adminQuizzesRouter.put('/lessons/:id/quiz', async (req, res, next) => {
  try {
    const input = quizSchema.parse(req.body);
    await prisma.$transaction(async (tx) => {
      const lesson = await findQuizLesson(tx, req.params.id);
      const quiz = await tx.quiz.upsert({
        where: { lessonId: lesson.id },
        update: input,
        create: { ...input, lessonId: lesson.id },
      });
      await audit(
        tx,
        req,
        lesson.quiz ? 'quiz.updated' : 'quiz.created',
        { type: 'quiz', id: quiz.id },
        { title: lesson.title, courseId: lesson.module.course.id },
      );
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
