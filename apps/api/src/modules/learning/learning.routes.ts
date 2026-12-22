import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireAuth, requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';

export const learningRouter = Router();

async function assertActiveEnrollment(userId: string, courseId: string) {
  const enrollment = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
  if (
    !enrollment ||
    (enrollment.status !== 'active' && enrollment.status !== 'completed') ||
    (enrollment.expiresAt && enrollment.expiresAt < new Date())
  ) {
    throw new AppError(403, 'ENROLLMENT_REQUIRED', 'Active course enrollment is required');
  }
  return enrollment;
}

learningRouter.get('/me/enrollments', requireAuth, async (req, res, next) => {
  try {
    const enrollments = await prisma.enrollment.findMany({
      where: { userId: req.auth!.sub },
      include: {
        course: {
          select: { id: true, slug: true, title: true, level: true, thumbnailKey: true },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });
    res.status(200).json({ enrollments });
  } catch (err) {
    next(err);
  }
});

learningRouter.get('/me/dashboard', requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const [enrollments, certificates] = await Promise.all([
      prisma.enrollment.findMany({
        where: { userId },
        include: { course: { select: { id: true, slug: true, title: true } } },
      }),
      prisma.certificate.count({ where: { userId, status: 'issued' } }),
    ]);

    const completedCount = enrollments.filter((e) => e.status === 'completed').length;
    res.status(200).json({
      stats: {
        enrolled: enrollments.length,
        completed: completedCount,
        certificates,
      },
      enrollments,
    });
  } catch (err) {
    next(err);
  }
});

learningRouter.get('/courses/:id/learn', requireAuth, async (req, res, next) => {
  try {
    const courseId = String(req.params.id);
    await assertActiveEnrollment(req.auth!.sub, courseId);

    const course = await prisma.course.findFirst({
      where: { id: courseId, status: 'published', deletedAt: null },
      include: {
        modules: {
          orderBy: { position: 'asc' },
          include: {
            lessons: {
              orderBy: { position: 'asc' },
              include: {
                lessonProgress: {
                  where: { userId: req.auth!.sub },
                  select: { status: true, lastPositionSec: true },
                },
              },
            },
          },
        },
      },
    });
    if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');

    res.status(200).json({
      course: {
        ...course,
        pricePaise: Number(course.pricePaise),
        compareAtPaise: course.compareAtPaise ? Number(course.compareAtPaise) : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

learningRouter.post('/lessons/:id/playback', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const lessonId = String(req.params.id);
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        module: { select: { courseId: true, course: { select: { status: true, deletedAt: true } } } },
        videoAsset: true,
      },
    });
    const course = lesson?.module.course;
    if (!lesson || course?.status !== 'published' || course.deletedAt) {
      throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found');
    }

    if (!lesson.isFreePreview) {
      await assertActiveEnrollment(req.auth!.sub, lesson.module.courseId);
    }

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
    const lessonId = String(req.params.id);
    const { watchedSeconds, lastPositionSec } = z
      .object({
        watchedSeconds: z.number().int().min(0),
        lastPositionSec: z.number().int().min(0),
      })
      .strict()
      .parse(req.body);

    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: { select: { courseId: true } } },
    });
    if (!lesson) throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found');

    await assertActiveEnrollment(req.auth!.sub, lesson.module.courseId);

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
    const lessonId = String(req.params.id);
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: { select: { courseId: true } } },
    });
    if (!lesson) throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found');

    await assertActiveEnrollment(req.auth!.sub, lesson.module.courseId);

    const progress = await prisma.lessonProgress.upsert({
      where: { userId_lessonId: { userId: req.auth!.sub, lessonId } },
      update: { status: 'completed', completedAt: new Date() },
      create: {
        userId: req.auth!.sub,
        lessonId,
        status: 'completed',
        completedAt: new Date(),
      },
    });

    res.status(200).json({ progress });
  } catch (err) {
    next(err);
  }
});

learningRouter.get('/me/certificates', requireAuth, async (req, res, next) => {
  try {
    const certificates = await prisma.certificate.findMany({
      where: { userId: req.auth!.sub },
      include: { course: { select: { title: true, slug: true } } },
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
