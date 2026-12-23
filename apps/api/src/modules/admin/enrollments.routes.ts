import { Router } from 'express';
import { formatIstDateTime } from '@jaskron/shared';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { hasAccess } from '../learning/enrollment.service.js';
import { notify } from '../notifications/notify.js';
import { audit } from './audit.js';
import {
  contains,
  id,
  learnerMatches,
  pageOf,
  reason,
  searchSchema,
} from './fields.js';
import { enrollmentSelect, toEnrollmentRows, whereShownStatus } from './people.js';

/** Who can open which course. Mounted under the admin router, which requires an administrator session. */
export const adminEnrollmentsRouter = Router();
adminEnrollmentsRouter.use(requireCsrf);

const listSchema = searchSchema.extend({
  status: z.enum(['active', 'suspended', 'revoked', 'expired', 'completed']).optional(),
  source: z.enum(['purchase', 'bundle', 'admin_grant', 'free']).optional(),
});

/** When access ends. `null` is for ever. */
const expiresAt = z
  .string()
  .datetime({ offset: true })
  .transform((v) => new Date(v))
  .refine((date) => date > new Date(), 'Choose a date in the future')
  .nullable();

const grantSchema = z.object({ userId: id, courseId: id, expiresAt, reason }).strict();

const changeSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('active'), expiresAt, reason }).strict(),
  z.object({ status: z.literal('revoked'), reason }).strict(),
]);

const alreadyEnrolled = () =>
  new AppError(409, 'ALREADY_ENROLLED', 'This learner already has this course');

adminEnrollmentsRouter.get('/enrollments', async (req, res, next) => {
  try {
    const { q, status, source, ...paging } = listSchema.parse(req.query);
    const where: Prisma.EnrollmentWhereInput = {
      ...(source && { source }),
      AND: [
        status ? whereShownStatus(status) : {},
        q ? { OR: [{ user: learnerMatches(q) }, { course: { title: contains(q) } }] } : {},
      ],
    };
    const [total, enrollments] = await Promise.all([
      prisma.enrollment.count({ where }),
      prisma.enrollment.findMany({
        where,
        orderBy: [{ enrolledAt: 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
        select: enrollmentSelect,
      }),
    ]);
    res
      .status(200)
      .json({ enrollments: await toEnrollmentRows(enrollments), total, ...paging });
  } catch (err) {
    next(err);
  }
});

/** One learner's progress in one course, lesson by lesson. */
adminEnrollmentsRouter.get('/enrollments/:id', async (req, res, next) => {
  try {
    const enrollment = await prisma.enrollment.findUnique({
      where: { id: id.parse(req.params.id) },
      select: enrollmentSelect,
    });
    if (!enrollment) throw new AppError(404, 'ENROLLMENT_NOT_FOUND', 'Enrollment not found');
    const { userId, courseId } = enrollment;
    const modules = await prisma.module.findMany({
      where: { courseId },
      orderBy: { position: 'asc' },
      select: {
        id: true,
        title: true,
        lessons: {
          orderBy: { position: 'asc' },
          select: {
            id: true,
            title: true,
            type: true,
            isRequired: true,
            lessonProgress: {
              where: { userId },
              select: { status: true, completedAt: true, updatedAt: true },
            },
            quiz: {
              select: {
                attempts: {
                  where: { userId, submittedAt: { not: null } },
                  orderBy: { scorePct: 'desc' },
                  select: { scorePct: true },
                },
              },
            },
          },
        },
      },
    });
    const activity = modules
      .flatMap((m) => m.lessons.flatMap((l) => l.lessonProgress))
      .map((p) => p.updatedAt.getTime());
    res.status(200).json({
      enrollment: (await toEnrollmentRows([enrollment]))[0],
      lastActiveAt: activity.length > 0 ? new Date(Math.max(...activity)) : null,
      modules: modules.map((m) => ({
        ...m,
        lessons: m.lessons.map(({ lessonProgress: [progress], quiz, ...lesson }) => ({
          ...lesson,
          quizAttempts: quiz?.attempts.length ?? 0,
          bestScorePct: quiz?.attempts[0]?.scorePct ?? null,
          started: progress !== undefined,
          completed: progress?.status === 'completed',
          completedAt: progress?.completedAt ?? null,
        })),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/** Gives a learner a course without payment. */
adminEnrollmentsRouter.post('/enrollments', async (req, res, next) => {
  try {
    const input = grantSchema.parse(req.body);
    const { userId, courseId } = input;
    const enrollment = await prisma.$transaction(async (tx) => {
      const [learner, course, existing] = [
        await tx.user.findFirst({ where: { id: userId, role: 'learner' }, select: { id: true } }),
        await tx.course.findFirst({
          where: { id: courseId, status: 'published', deletedAt: null },
          select: { id: true, title: true, slug: true },
        }),
        await tx.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } }),
      ];
      if (!learner) throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student not found');
      if (!course) {
        throw new AppError(404, 'COURSE_NOT_FOUND', 'Choose a published course');
      }
      if (hasAccess(existing)) {
        throw alreadyEnrolled();
      }
      const access = { source: 'admin_grant', expiresAt: input.expiresAt } as const;
      const granted = existing
        ? await tx.enrollment.update({
            where: { id: existing.id },
            data: { ...access, status: existing.completedAt ? 'completed' : 'active' },
            select: enrollmentSelect,
          })
        : await tx.enrollment.create({
            data: { ...access, userId, courseId },
            select: enrollmentSelect,
          });
      await audit(tx, req, 'enrollment.granted', { type: 'enrollment', id: granted.id }, {
        userId,
        courseId,
        reason: input.reason,
        expiresAt: input.expiresAt?.toISOString() ?? null,
      });
      await notify(tx, userId, {
        title: `You can now open ${course.title}`,
        body: `We added this course to your account.${input.expiresAt ? ` You can open it until ${formatIstDateTime(input.expiresAt)}.` : ''}`,
        link: `/learn/${course.slug}`,
        linkLabel: 'Start learning',
      });
      return granted;
    });
    res.status(201).json({ enrollment: (await toEnrollmentRows([enrollment]))[0] });
  } catch (err) {
    // Two administrators at once: the second one finds the enrollment already there.
    const twice = err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
    next(twice ? alreadyEnrolled() : err);
  }
});

/** Removes access, gives it back, or changes when it ends. */
adminEnrollmentsRouter.put('/enrollments/:id', async (req, res, next) => {
  try {
    const input = changeSchema.parse(req.body);
    const enrollment = await prisma.$transaction(async (tx) => {
      const before = await tx.enrollment.findUnique({ where: { id: id.parse(req.params.id) } });
      if (!before) throw new AppError(404, 'ENROLLMENT_NOT_FOUND', 'Enrollment not found');

      const log = { userId: before.userId, courseId: before.courseId, reason: input.reason };
      const entity = { type: 'enrollment', id: before.id };
      if (input.status === 'revoked') {
        if (before.status !== 'revoked') await audit(tx, req, 'enrollment.revoked', entity, log);
        return tx.enrollment.update({
          where: { id: before.id },
          data: { status: 'revoked' },
          select: enrollmentSelect,
        });
      }
      await audit(
        tx,
        req,
        hasAccess(before) ? 'enrollment.end_changed' : 'enrollment.restored',
        entity,
        {
          ...log,
          expiresAt: {
            from: before.expiresAt?.toISOString() ?? null,
            to: input.expiresAt?.toISOString() ?? null,
          },
        },
      );
      return tx.enrollment.update({
        where: { id: before.id },
        data: {
          status: before.completedAt ? 'completed' : 'active',
          expiresAt: input.expiresAt,
        },
        select: enrollmentSelect,
      });
    });
    res.status(200).json({ enrollment: (await toEnrollmentRows([enrollment]))[0] });
  } catch (err) {
    next(err);
  }
});
