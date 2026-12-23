import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { tellLearners } from '../learning/session-reminders.js';
import { audit } from './audit.js';
import { contains, id, joined, pageOf, searchSchema, title } from './fields.js';

/** Live sessions in an outside meeting tool. Mounted under the admin router. */
export const adminLiveSessionsRouter = Router();
adminLiveSessionsRouter.use(requireCsrf);

const sessionSchema = z
  .object({
    courseId: id,
    title,
    startsAt: z
      .string()
      .datetime({ offset: true })
      .transform((v) => new Date(v))
      .refine((v) => v > new Date(), 'Choose a time in the future'),
    durationMin: z.number().int().min(5).max(600),
    // Shown to learners as a link and never opened by the server.
    joinUrl: z
      .string()
      .trim()
      .url()
      .max(1000)
      .refine((v) => new URL(v).protocol === 'https:', 'The link must start with https://'),
  })
  .strict();

/** Telling a whole course can take longer than Prisma's usual five seconds. */
const TIMEOUT = { timeout: 60_000 };

async function assertCourse(tx: Prisma.TransactionClient, courseId: string) {
  if ((await tx.course.count({ where: { id: courseId, deletedAt: null } })) === 0) {
    throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
  }
}

/** Locks a session that can still change. */
async function lockUpcoming(tx: Prisma.TransactionClient, rawId: unknown) {
  const where = { id: id.parse(rawId) };
  await tx.$queryRaw`SELECT "id" FROM "LiveSession" WHERE "id" = ${where.id}::uuid FOR UPDATE`;
  const session = await tx.liveSession.findUnique({ where });
  if (!session) throw new AppError(404, 'SESSION_NOT_FOUND', 'Live session not found');
  if (session.cancelledAt || session.startsAt <= new Date()) {
    throw new AppError(409, 'SESSION_CLOSED', 'This session has started, ended or been cancelled');
  }
  return session;
}

adminLiveSessionsRouter.get('/live-sessions', async (req, res, next) => {
  try {
    const { q, status, ...paging } = searchSchema
      .extend({ status: z.enum(['upcoming', 'past', 'cancelled']).optional() })
      .parse(req.query);
    const now = new Date();
    const where: Prisma.LiveSessionWhereInput = {
      ...(status && { cancelledAt: status === 'cancelled' ? { not: null } : null }),
      ...(status === 'upcoming' && { startsAt: { gt: now } }),
      ...(status === 'past' && { startsAt: { lte: now } }),
      ...(q && { OR: [{ title: contains(q) }, { course: { title: contains(q) } }] }),
    };
    const [total, sessions] = await Promise.all([
      prisma.liveSession.count({ where }),
      prisma.liveSession.findMany({
        where,
        orderBy: [{ startsAt: status === 'upcoming' ? 'asc' : 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
        select: {
          id: true,
          courseId: true,
          title: true,
          startsAt: true,
          durationMin: true,
          joinUrl: true,
          cancelledAt: true,
          course: {
            select: { title: true, _count: { select: { enrollments: { where: joined } } } },
          },
        },
      }),
    ]);
    res.status(200).json({
      sessions: sessions.map(({ course, cancelledAt, ...s }) => ({
        ...s,
        courseTitle: course.title,
        learnerCount: course._count.enrollments,
        status: cancelledAt ? 'cancelled' : s.startsAt > now ? 'upcoming' : 'past',
      })),
      total,
      ...paging,
    });
  } catch (err) {
    next(err);
  }
});

adminLiveSessionsRouter.post('/live-sessions', async (req, res, next) => {
  try {
    const input = sessionSchema.parse(req.body);
    const session = await prisma.$transaction(async (tx) => {
      await assertCourse(tx, input.courseId);
      const created = await tx.liveSession.create({ data: input, select: { id: true } });
      await audit(tx, req, 'session.created', { type: 'session', id: created.id }, {
        title: input.title,
        courseId: input.courseId,
        startsAt: input.startsAt.toISOString(),
      });
      return created;
    });
    res.status(201).json({ session });
  } catch (err) {
    next(err);
  }
});

adminLiveSessionsRouter.put('/live-sessions/:id', async (req, res, next) => {
  try {
    const input = sessionSchema.parse(req.body);
    await prisma.$transaction(async (tx) => {
      const before = await lockUpcoming(tx, req.params.id);
      await assertCourse(tx, input.courseId);
      if (input.courseId !== before.courseId) {
        throw new AppError(400, 'COURSE_FIXED', 'Cancel this session and create one for the other course');
      }
      const changed = (Object.keys(input) as (keyof typeof input)[]).filter(
        (key) => input[key].valueOf() !== before[key].valueOf(),
      );
      if (changed.length === 0) return;
      const moved = changed.includes('startsAt');
      const updated = await tx.liveSession.update({
        where: { id: before.id },
        // A new time needs new reminders.
        data: { ...input, ...(moved && { dayReminderAt: null, hourReminderAt: null }) },
      });
      if (moved) await tellLearners(tx, updated, 'New time');
      await audit(tx, req, 'session.updated', { type: 'session', id: before.id }, {
        title: input.title,
        courseId: input.courseId,
        changed,
      });
    }, TIMEOUT);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

adminLiveSessionsRouter.put('/live-sessions/:id/cancel', async (req, res, next) => {
  try {
    await prisma.$transaction(async (tx) => {
      const session = await lockUpcoming(tx, req.params.id);
      await tx.liveSession.update({ where: { id: session.id }, data: { cancelledAt: new Date() } });
      await tellLearners(tx, session, 'Cancelled');
      await audit(tx, req, 'session.cancelled', { type: 'session', id: session.id }, {
        title: session.title,
        courseId: session.courseId,
      });
    }, TIMEOUT);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
