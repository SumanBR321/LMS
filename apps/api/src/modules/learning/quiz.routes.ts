import { Router } from 'express';
import { prisma } from '../../db/prisma.js';
import { requireAuth, requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { hasAccess, loadLesson } from './enrollment.service.js';
import {
  findAttempt,
  getOverviews,
  saveAnswers,
  startAttempt,
  submitAttempt,
  toLearnerView,
} from './quiz.service.js';

/** Quizzes for learners. Every query is scoped to `req.auth.sub`. */
export const quizRouter = Router();

async function loadQuiz(userId: string, rawLessonId: unknown) {
  const lesson = await loadLesson(userId, rawLessonId);
  const quiz =
    lesson.type === 'quiz' && (await prisma.quiz.findUnique({ where: { lessonId: lesson.id } }));
  if (!quiz) throw new AppError(404, 'QUIZ_NOT_FOUND', 'This quiz is not available yet');
  return quiz;
}

/** An own attempt, while the learner still has the course. */
async function loadAttempt(userId: string, rawId: unknown) {
  const attempt = await findAttempt(userId, rawId);
  const { lessonId } = await prisma.quiz.findUniqueOrThrow({
    where: { id: attempt.quizId },
    select: { lessonId: true },
  });
  await loadLesson(userId, lessonId);
  return attempt;
}

quizRouter.get('/me/quizzes', requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const enrollments = await prisma.enrollment.findMany({
      where: { userId, course: { status: 'published', deletedAt: null } },
      select: { courseId: true, status: true, expiresAt: true },
    });
    const quizzes = await prisma.quiz.findMany({
      where: {
        lesson: {
          type: 'quiz',
          module: { courseId: { in: enrollments.filter(hasAccess).map((e) => e.courseId) } },
        },
      },
      orderBy: [
        { lesson: { module: { course: { title: 'asc' } } } },
        { lesson: { module: { position: 'asc' } } },
        { lesson: { position: 'asc' } },
      ],
      include: {
        lesson: {
          select: {
            title: true,
            module: { select: { course: { select: { title: true, slug: true } } } },
          },
        },
      },
    });
    const overviews = await getOverviews(userId, quizzes);
    res.status(200).json({
      quizzes: quizzes.map(({ id, lessonId, lesson }) => ({
        lessonId,
        title: lesson.title,
        course: lesson.module.course,
        overview: overviews.get(id),
      })),
    });
  } catch (err) {
    next(err);
  }
});

quizRouter.get('/lessons/:id/quiz', requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const quiz = await loadQuiz(userId, req.params.id);
    res.status(200).json({ overview: (await getOverviews(userId, [quiz])).get(quiz.id) });
  } catch (err) {
    next(err);
  }
});

quizRouter.post('/lessons/:id/quiz/attempts', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const attempt = await startAttempt(userId, await loadQuiz(userId, req.params.id));
    res.status(201).json({ attempt: await toLearnerView(attempt) });
  } catch (err) {
    next(err);
  }
});

quizRouter.get('/quiz-attempts/:id', requireAuth, async (req, res, next) => {
  try {
    const attempt = await loadAttempt(req.auth!.sub, req.params.id);
    res.status(200).json({ attempt: await toLearnerView(attempt) });
  } catch (err) {
    next(err);
  }
});

quizRouter.put('/quiz-attempts/:id/answers', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    await saveAnswers(await loadAttempt(req.auth!.sub, req.params.id), req.body);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

quizRouter.post('/quiz-attempts/:id/submit', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const attempt = await submitAttempt(await loadAttempt(req.auth!.sub, req.params.id), req.body);
    res.status(200).json({ attempt: await toLearnerView(attempt) });
  } catch (err) {
    next(err);
  }
});
