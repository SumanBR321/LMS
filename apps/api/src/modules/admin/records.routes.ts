import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { webhookPayloadSchema } from '../commerce/webhook.service.js';
import { requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { toGrade } from './assignments.routes.js';
import { audit } from './audit.js';
import { id, learnerMatches, pageOf, pageSchema, reason, searchSchema } from './fields.js';
import { orderSelect, toOrderRows } from './orders.js';
import { learnerSelect, loadTitles } from './people.js';

/**
 * Overview, payments and the audit log. Payments themselves change only through Razorpay's verified
 * webhook, and nothing may edit the audit log.
 */
export const adminRecordsRouter = Router();

const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_ZONE = 'Asia/Kolkata';
const dayInIndia = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE });

adminRecordsRouter.get('/dashboard', async (req, res, next) => {
  try {
    const { days } = z
      .object({ days: z.enum(['7', '30', '90']).default('30').transform(Number) })
      .parse(req.query);
    // Whole days in India, today included, so the totals match the chart.
    const labels = Array.from({ length: days }, (_, i) =>
      dayInIndia.format(new Date(Date.now() - (days - 1 - i) * DAY_MS)),
    );
    const since = new Date(`${labels[0]}T00:00:00+05:30`);
    const inPeriod = { gte: since };
    const revenue = (where: Prisma.OrderWhereInput) =>
      prisma.order
        .aggregate({ where: { status: 'paid', ...where }, _sum: { totalPaise: true } })
        .then((r) => Number(r._sum.totalPaise ?? 0n));

    const [
      learners,
      newLearners,
      courses,
      bundles,
      revenuePaise,
      newRevenuePaise,
      perDay,
      perCourse,
      recentOrders,
      paymentsToReview,
      deletionRequests,
      newMessages,
      submissionsToGrade,
    ] = await Promise.all([
      prisma.user.count({ where: { role: 'learner' } }),
      prisma.user.count({ where: { role: 'learner', createdAt: inPeriod } }),
      prisma.course.count({ where: { status: 'published', deletedAt: null } }),
      prisma.bundle.count({ where: { status: 'published' } }),
      revenue({}),
      revenue({ payments: { some: { capturedAt: inPeriod } } }),
      prisma.$queryRaw<{ day: string; count: number }[]>`
        SELECT to_char("enrolledAt" AT TIME ZONE ${TIME_ZONE}, 'YYYY-MM-DD') AS "day",
               count(*)::int AS "count"
        FROM "Enrollment" WHERE "enrolledAt" >= ${since} GROUP BY 1`,
      prisma.enrollment.groupBy({
        by: ['courseId'],
        where: { enrolledAt: inPeriod },
        _count: { _all: true },
        orderBy: [{ _count: { courseId: 'desc' } }, { courseId: 'asc' }],
      }),
      prisma.order.findMany({
        where: { status: { in: ['paid', 'failed', 'refunded', 'partially_refunded'] } },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: orderSelect,
      }),
      prisma.webhookEvent.count({ where: { status: 'failed', handledAt: null } }),
      // Suspended accounts have been dealt with.
      prisma.user.count({
        where: { deletionRequestedAt: { not: null }, status: { not: 'suspended' } },
      }),
      prisma.contactMessage.count({ where: { handledAt: null } }),
      prisma.submission.count({ where: toGrade }),
    ]);

    const top = perCourse.slice(0, 4);
    const titles = await loadTitles(top.map((c) => c.courseId), []);
    const others = perCourse.slice(4).reduce((sum, c) => sum + c._count._all, 0);
    const counts = new Map(perDay.map((d) => [d.day, d.count]));
    res.status(200).json({
      days,
      totals: { learners, courses, bundles, revenuePaise },
      period: { newLearners, revenuePaise: newRevenuePaise },
      enrollmentsPerDay: labels.map((day) => ({ day, count: counts.get(day) ?? 0 })),
      enrollmentsPerCourse: [
        ...top.map((c) => ({ title: titles.get(c.courseId) ?? 'Course', count: c._count._all })),
        ...(others > 0 ? [{ title: 'Other courses', count: others }] : []),
      ],
      recentOrders: toOrderRows(recentOrders),
      paymentsToReview,
      deletionRequests,
      newMessages,
      submissionsToGrade,
    });
  } catch (err) {
    next(err);
  }
});

adminRecordsRouter.get('/payments', async (req, res, next) => {
  try {
    const { q, status, ...paging } = searchSchema
      .extend({
        status: z
          .enum(['created', 'pending', 'paid', 'failed', 'refunded', 'partially_refunded'])
          .optional(),
      })
      .parse(req.query);
    // Order numbers are shown as JL-000123.
    const number = /^JL-(\d{1,9})$/i.exec(q ?? '')?.[1];
    const where: Prisma.OrderWhereInput = {
      ...(status && { status }),
      ...(q && {
        OR: [
          { user: learnerMatches(q) },
          { razorpayOrderId: q },
          ...(number ? [{ number: Number(number) }] : []),
          { payments: { some: { razorpayPaymentId: q } } },
        ],
      }),
    };
    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
        select: orderSelect,
      }),
    ]);
    res.status(200).json({ orders: toOrderRows(orders), total, ...paging });
  } catch (err) {
    next(err);
  }
});

adminRecordsRouter.get('/payments/events', async (req, res, next) => {
  try {
    const { status, ...paging } = pageSchema
      .extend({
        status: z.enum(['received', 'processed', 'failed', 'handled', 'ignored']).optional(),
      })
      .parse(req.query);
    const where: Prisma.WebhookEventWhereInput =
      status === 'handled'
        ? { handledAt: { not: null } }
        : status
          ? { status, handledAt: null }
          : {};
    const [total, events] = await Promise.all([
      prisma.webhookEvent.count({ where }),
      prisma.webhookEvent.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
        select: {
          id: true,
          eventId: true,
          eventType: true,
          status: true,
          error: true,
          handledAt: true,
          createdAt: true,
          payload: true,
        },
      }),
    ]);
    res.status(200).json({
      // Only the two ids: the rest of the payload can hold a learner's bank or contact details.
      events: events.map(({ payload, handledAt, ...event }) => {
        const payment = webhookPayloadSchema.safeParse(payload).data?.payload?.payment?.entity;
        return {
          ...event,
          status: handledAt ? 'handled' : event.status,
          razorpayOrderId: payment?.order_id ?? null,
          razorpayPaymentId: payment?.id ?? null,
        };
      }),
      total,
      ...paging,
    });
  } catch (err) {
    next(err);
  }
});

/** Notes that an administrator dealt with a message that could not be applied. Changes no payment. */
adminRecordsRouter.put('/payments/events/:id/handled', requireCsrf, async (req, res, next) => {
  try {
    const input = z.object({ reason }).strict().parse(req.body);
    await prisma.$transaction(async (tx) => {
      const eventRowId = id.parse(req.params.id);
      const done = await tx.webhookEvent.updateMany({
        where: { id: eventRowId, status: 'failed', handledAt: null },
        data: { handledAt: new Date() },
      });
      if (done.count === 0) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'No message is waiting for review here');
      }
      await audit(tx, req, 'payment_message.handled', { type: 'payment', id: eventRowId }, {
        reason: input.reason,
      });
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

const AREAS = {
  students: ['user'],
  enrollments: ['enrollment'],
  courses: ['course', 'module', 'lesson', 'quiz', 'assignment', 'category'],
  submissions: ['submission'],
  bundles: ['bundle'],
  coupons: ['coupon'],
  payments: ['payment'],
  sessions: ['session'],
  announcements: ['announcement'],
  messages: ['message'],
  settings: ['settings'],
};
const areaNames = Object.keys(AREAS) as [keyof typeof AREAS, ...(keyof typeof AREAS)[]];

adminRecordsRouter.get('/audit-log', async (req, res, next) => {
  try {
    const { area, ...paging } = pageSchema
      .extend({ area: z.enum(areaNames).optional() })
      .parse(req.query);
    const where: Prisma.AuditLogWhereInput = area ? { entityType: { in: AREAS[area] } } : {};
    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
        include: { actor: { select: { fullName: true, email: true } } },
      }),
    ]);

    // Entries store ids. The page shows today's names for them, or the name kept when deleting.
    const facts = logs.map((log) => {
      const meta = log.metadata as Record<string, unknown>;
      const text = (key: string) => (typeof meta[key] === 'string' ? (meta[key] as string) : null);
      const own = (type: string) => (log.entityType === type ? log.entityId : null);
      return {
        title: text('title') ?? text('name'),
        userId: own('user') ?? text('userId'),
        courseId: own('course') ?? text('courseId'),
        bundleId: own('bundle'),
      };
    });
    const present = (ids: (string | null)[]) => ids.filter((v): v is string => v !== null);
    const [titles, users] = await Promise.all([
      loadTitles(present(facts.map((f) => f.courseId)), present(facts.map((f) => f.bundleId))),
      prisma.user.findMany({
        where: { id: { in: present(facts.map((f) => f.userId)) } },
        select: learnerSelect,
      }),
    ]);
    const names = new Map(users.map((u) => [u.id, u.fullName]));

    res.status(200).json({
      logs: logs.map((log, i) => {
        const { title, userId, courseId, bundleId } = facts[i]!;
        const current =
          (courseId && titles.get(courseId)) || (bundleId && titles.get(bundleId)) || title;
        const isCurrent = log.entityType === 'course' || log.entityType === 'bundle';
        const parts = present([
          userId && (names.get(userId) ?? null),
          isCurrent ? null : title,
          current,
        ]);
        return {
          id: log.id,
          action: log.action,
          entityType: log.entityType,
          entityId: log.entityId,
          target: [...new Set(parts)].join(', ') || null,
          metadata: log.metadata,
          ip: log.ip,
          createdAt: log.createdAt,
          actor: log.actor,
        };
      }),
      total,
      ...paging,
    });
  } catch (err) {
    next(err);
  }
});
