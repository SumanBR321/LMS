import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireAuth, requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import {
  assertActiveEnrollment,
  completeLesson,
  enrollInFreeCourse,
  getMyCourses,
  getUpcomingSessions,
  isLessonDone,
  progressModules,
  summarizeProgress,
} from './enrollment.service.js';

export const learningRouter = Router();

const idSchema = z.string().uuid();

/** Finds a lesson the user may open. Lessons of unpublished courses do not exist for learners. */
async function loadLesson(userId: string, rawId: unknown, options = { allowPreview: false }) {
  const lesson = await prisma.lesson.findFirst({
    where: {
      id: idSchema.parse(rawId),
      module: { course: { status: 'published', deletedAt: null } },
    },
    include: { module: { select: { courseId: true } }, videoAsset: true },
  });
  if (!lesson) throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found');
  if (!(options.allowPreview && lesson.isFreePreview)) {
    await assertActiveEnrollment(userId, lesson.module.courseId);
  }
  return lesson;
}

learningRouter.post('/courses/:id/enroll', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    await enrollInFreeCourse(req.auth!.sub, idSchema.parse(req.params.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

learningRouter.get('/me/enrollments', requireAuth, async (req, res, next) => {
  try {
    res.status(200).json({ enrollments: await getMyCourses(req.auth!.sub) });
  } catch (err) {
    next(err);
  }
});

learningRouter.get('/me/dashboard', requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const [enrollments, liveSessions, notifications] = await Promise.all([
      getMyCourses(userId),
      getUpcomingSessions(userId),
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, title: true, body: true, createdAt: true },
      }),
    ]);
    const open = enrollments.filter((e) => e.canLearn);
    const pendingAssignments = await prisma.assignment.count({
      where: {
        courseId: { in: open.map((e) => e.course.id) },
        submissions: { none: { userId } },
      },
    });

    res.status(200).json({
      stats: {
        enrolled: open.length,
        completed: open.filter((e) => e.completed).length,
        progressPct: open.length
          ? Math.floor(open.reduce((sum, e) => sum + e.progressPct, 0) / open.length)
          : 0,
        pendingAssignments,
      },
      enrollments,
      nextSession: liveSessions[0] ?? null,
      notifications,
    });
  } catch (err) {
    next(err);
  }
});

learningRouter.get('/me/live-sessions', requireAuth, async (req, res, next) => {
  try {
    res.status(200).json({ sessions: await getUpcomingSessions(req.auth!.sub) });
  } catch (err) {
    next(err);
  }
});

learningRouter.get('/courses/:slug/learn', requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const { select, orderBy } = progressModules(userId);
    const course = await prisma.course.findFirst({
      where: { slug: String(req.params.slug), status: 'published', deletedAt: null },
      select: {
        id: true,
        slug: true,
        title: true,
        modules: {
          orderBy,
          select: {
            ...select,
            lessons: {
              ...select.lessons,
              select: { ...select.lessons.select, type: true, body: true },
            },
          },
        },
      },
    });
    if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
    await assertActiveEnrollment(userId, course.id);

    res.status(200).json({
      course: {
        ...course,
        modules: course.modules.map((m) => ({
          ...m,
          lessons: m.lessons.map(({ lessonProgress, ...lesson }) => ({
            ...lesson,
            completed: isLessonDone({ lessonProgress }),
          })),
        })),
      },
      progress: summarizeProgress(course.modules),
    });
  } catch (err) {
    next(err);
  }
});

learningRouter.post('/lessons/:id/playback', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const lesson = await loadLesson(req.auth!.sub, req.params.id, { allowPreview: true });

    // Short-lived signed playback token placeholder (wired to Mux/CloudFront keys in prod)
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    const playbackToken = crypto.randomBytes(24).toString('hex');

    res.status(200).json({
      playbackId: lesson.videoAsset?.playbackId ?? null,
      playbackToken,
      expiresAt,
    });
  } catch (err) {
    next(err);
  }
});

learningRouter.put('/lessons/:id/progress', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const { watchedSeconds, lastPositionSec } = z
      .object({
        watchedSeconds: z.number().int().min(0),
        lastPositionSec: z.number().int().min(0),
      })
      .strict()
      .parse(req.body);

    const { id: lessonId } = await loadLesson(req.auth!.sub, req.params.id);

    const progress = await prisma.lessonProgress.upsert({
      where: { userId_lessonId: { userId: req.auth!.sub, lessonId } },
      // Status is left alone so rewatching does not un-complete a lesson.
      update: { watchedSeconds, lastPositionSec },
      create: {
        userId: req.auth!.sub,
        lessonId,
        watchedSeconds,
        lastPositionSec,
        status: 'in_progress',
      },
    });

    res.status(200).json({ progress });
  } catch (err) {
    next(err);
  }
});

learningRouter.post('/lessons/:id/complete', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const lesson = await loadLesson(userId, req.params.id);
    const progress = await completeLesson(userId, lesson.id, lesson.module.courseId);
    res.status(200).json({ progress });
  } catch (err) {
    next(err);
  }
});

learningRouter.get('/me/certificates', requireAuth, async (req, res, next) => {
  try {
    const certificates = await prisma.certificate.findMany({
      where: { userId: req.auth!.sub, status: 'issued' },
      select: {
        id: true,
        certificateNo: true,
        verificationCode: true,
        issuedAt: true,
        course: { select: { title: true, slug: true } },
      },
      orderBy: { issuedAt: 'desc' },
    });
    res.status(200).json({ certificates });
  } catch (err) {
    next(err);
  }
});

learningRouter.get('/certificates/verify/:code', async (req, res, next) => {
  try {
    const cert = await prisma.certificate.findUnique({
      where: { verificationCode: String(req.params.code) },
      select: {
        certificateNo: true,
        status: true,
        issuedAt: true,
        user: { select: { fullName: true } },
        course: { select: { title: true } },
      },
    });

    if (!cert) {
      throw new AppError(404, 'CERTIFICATE_NOT_FOUND', 'Certificate not found');
    }

    res.status(200).json({
      certificate: {
        certificateNo: cert.certificateNo,
        status: cert.status,
        issuedAt: cert.issuedAt,
        recipientName: cert.user.fullName,
        courseTitle: cert.course.title,
      },
    });
  } catch (err) {
    next(err);
  }
});
