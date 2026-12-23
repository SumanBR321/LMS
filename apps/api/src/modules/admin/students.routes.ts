import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { sendTokenEmail } from '../auth/email-tokens.js';
import { audit } from './audit.js';
import { id, joined, learnerMatches, pageOf, reason, searchSchema } from './fields.js';
import { orderSelect, toOrderRows } from './orders.js';
import { enrollmentSelect, loadTitles, toEnrollmentRows } from './people.js';

/** Learner accounts. Mounted under the admin router, which requires an administrator session. */
export const adminStudentsRouter = Router();
adminStudentsRouter.use(requireCsrf);

const listSchema = searchSchema.extend({
  status: z.enum(['pending', 'active', 'suspended', 'leaving']).optional(),
});

/** Only learners: administrators cannot suspend each other, or themselves, from here. */
async function findStudent(tx: Prisma.TransactionClient, rawId: unknown) {
  const student = await tx.user.findFirst({
    where: { id: id.parse(rawId), role: 'learner' },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      status: true,
      emailVerifiedAt: true,
      lastLoginAt: true,
      createdAt: true,
      deletionRequestedAt: true,
    },
  });
  if (!student) throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student not found');
  return student;
}

adminStudentsRouter.get('/students', async (req, res, next) => {
  try {
    const { q, status, ...paging } = listSchema.parse(req.query);
    const where: Prisma.UserWhereInput = {
      role: 'learner',
      // Learners who asked for their account to be deleted.
      ...(status === 'leaving' ? { deletionRequestedAt: { not: null } } : status && { status }),
      ...(q && learnerMatches(q)),
    };
    const [total, students] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
        select: {
          id: true,
          fullName: true,
          email: true,
          status: true,
          createdAt: true,
          lastLoginAt: true,
          deletionRequestedAt: true,
          _count: { select: { enrollments: { where: joined } } },
        },
      }),
    ]);
    res.status(200).json({
      students: students.map(({ _count, ...s }) => ({ ...s, courseCount: _count.enrollments })),
      total,
      ...paging,
    });
  } catch (err) {
    next(err);
  }
});

adminStudentsRouter.get('/students/:id', async (req, res, next) => {
  try {
    const student = await findStudent(prisma, req.params.id);
    const [enrollments, orders, history] = await Promise.all([
      prisma.enrollment.findMany({
        where: { userId: student.id },
        orderBy: { enrolledAt: 'desc' },
        select: enrollmentSelect,
      }),
      prisma.order.findMany({
        where: { userId: student.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: orderSelect,
      }),
      prisma.auditLog.findMany({
        where: {
          OR: [
            { entityType: 'user', entityId: student.id },
            { metadata: { path: ['userId'], equals: student.id } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          action: true,
          metadata: true,
          createdAt: true,
          actor: { select: { fullName: true } },
        },
      }),
    ]);
    const courseOf = (metadata: unknown) => {
      const { courseId } = metadata as { courseId?: unknown };
      return typeof courseId === 'string' ? courseId : '';
    };
    const titles = await loadTitles(history.map((h) => courseOf(h.metadata)).filter(Boolean), []);
    res.status(200).json({
      student,
      enrollments: await toEnrollmentRows(enrollments),
      orders: toOrderRows(orders),
      history: history.map(({ actor, ...entry }) => ({
        ...entry,
        actorName: actor?.fullName ?? null,
        courseTitle: titles.get(courseOf(entry.metadata)) ?? null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminStudentsRouter.put('/students/:id/status', async (req, res, next) => {
  try {
    const input = z
      .object({ status: z.enum(['active', 'suspended']), reason })
      .strict()
      .parse(req.body);
    const student = await prisma.$transaction(async (tx) => {
      const before = await findStudent(tx, req.params.id);
      const suspend = input.status === 'suspended';
      if (suspend === (before.status === 'suspended')) return before;
      const updated = await tx.user.update({
        where: { id: before.id },
        // Lifting a suspension must not confirm an email address nobody has confirmed.
        data: { status: suspend ? 'suspended' : before.emailVerifiedAt ? 'active' : 'pending' },
        select: { status: true },
      });
      if (suspend) {
        await tx.refreshToken.updateMany({
          where: { userId: before.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      await audit(
        tx,
        req,
        suspend ? 'user.suspended' : 'user.activated',
        { type: 'user', id: before.id },
        { reason: input.reason },
      );
      return { ...before, ...updated };
    });
    res.status(200).json({ student });
  } catch (err) {
    next(err);
  }
});

/** Emails the learner the same link as "Forgot password". The administrator never sees it. */
adminStudentsRouter.post('/students/:id/password-reset', async (req, res, next) => {
  try {
    const student = await prisma.$transaction(async (tx) => {
      const found = await findStudent(tx, req.params.id);
      if (found.status === 'suspended') {
        throw new AppError(409, 'ACCOUNT_SUSPENDED', 'Activate the account first');
      }
      await audit(tx, req, 'user.password_reset_sent', { type: 'user', id: found.id });
      return found;
    });
    void sendTokenEmail(student, 'reset_password');
    res.status(202).json({ message: 'Password reset email requested' });
  } catch (err) {
    next(err);
  }
});
