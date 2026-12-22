import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireAuth, requireCsrf, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

async function writeAuditLog(params: {
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: object;
  ip?: string;
}) {
  await prisma.auditLog.create({
    data: {
      actorId: params.actorId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      metadata: params.metadata ?? {},
      ip: params.ip ?? null,
    },
  });
}

adminRouter.get('/dashboard', async (_req, res, next) => {
  try {
    const [totalLearners, totalCourses, totalBundles, revenueAgg] = await Promise.all([
      prisma.user.count({ where: { role: 'learner' } }),
      prisma.course.count({ where: { deletedAt: null } }),
      prisma.bundle.count(),
      prisma.order.aggregate({
        where: { status: 'paid' },
        _sum: { totalPaise: true },
      }),
    ]);

    res.status(200).json({
      metrics: {
        totalLearners,
        totalCourses,
        totalBundles,
        totalRevenuePaise: Number(revenueAgg._sum.totalPaise ?? 0n),
      },
    });
  } catch (err) {
    next(err);
  }
});

const courseSchema = z
  .object({
    slug: z.string().trim().min(2).max(120),
    title: z.string().trim().min(2).max(200),
    summary: z.string().trim().max(500).optional(),
    pricePaise: z.number().int().min(0),
    status: z.enum(['draft', 'published', 'archived']).default('draft'),
  })
  .strict();

adminRouter.post('/courses', requireCsrf, async (req, res, next) => {
  try {
    const input = courseSchema.parse(req.body);
    const course = await prisma.course.create({
      data: {
        slug: input.slug,
        title: input.title,
        summary: input.summary ?? null,
        pricePaise: BigInt(input.pricePaise),
        status: input.status,
      },
    });

    await writeAuditLog({
      actorId: req.auth!.sub,
      action: 'course.created',
      entityType: 'course',
      entityId: course.id,
      ip: req.ip,
    });

    res.status(201).json({
      course: { ...course, pricePaise: Number(course.pricePaise) },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/courses/:id', requireCsrf, async (req, res, next) => {
  try {
    const courseId = String(req.params.id);
    const enrollmentCount = await prisma.enrollment.count({ where: { courseId } });

    if (enrollmentCount > 0) {
      await prisma.course.update({
        where: { id: courseId },
        data: { status: 'archived', deletedAt: new Date() },
      });
    } else {
      await prisma.course.update({
        where: { id: courseId },
        data: { deletedAt: new Date() },
      });
    }

    await writeAuditLog({
      actorId: req.auth!.sub,
      action: 'course.deleted',
      entityType: 'course',
      entityId: courseId,
      metadata: { archivedOnly: enrollmentCount > 0 },
      ip: req.ip,
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/students', async (_req, res, next) => {
  try {
    const students = await prisma.user.findMany({
      where: { role: 'learner' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        fullName: true,
        status: true,
        createdAt: true,
        _count: { select: { enrollments: true } },
      },
    });
    res.status(200).json({ students });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/students/:id/status', requireCsrf, async (req, res, next) => {
  try {
    const studentId = String(req.params.id);
    const { status } = z.object({ status: z.enum(['active', 'suspended']) }).strict().parse(req.body);

    const updated = await prisma.user.update({
      where: { id: studentId },
      data: { status },
      select: { id: true, email: true, status: true },
    });

    await writeAuditLog({
      actorId: req.auth!.sub,
      action: `user.${status}`,
      entityType: 'user',
      entityId: studentId,
      ip: req.ip,
    });

    res.status(200).json({ student: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/enrollments', requireCsrf, async (req, res, next) => {
  try {
    const { userId, courseId } = z
      .object({ userId: z.string().uuid(), courseId: z.string().uuid() })
      .strict()
      .parse(req.body);

    const enrollment = await prisma.enrollment.upsert({
      where: { userId_courseId: { userId, courseId } },
      update: { status: 'active', source: 'admin_grant' },
      create: { userId, courseId, source: 'admin_grant', status: 'active' },
    });

    await writeAuditLog({
      actorId: req.auth!.sub,
      action: 'enrollment.granted',
      entityType: 'enrollment',
      entityId: enrollment.id,
      metadata: { userId, courseId },
      ip: req.ip,
    });

    res.status(201).json({ enrollment });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/enrollments/:id', requireCsrf, async (req, res, next) => {
  try {
    const enrollmentId = String(req.params.id);
    const existing = await prisma.enrollment.findUnique({ where: { id: enrollmentId } });
    if (!existing) throw new AppError(404, 'ENROLLMENT_NOT_FOUND', 'Enrollment not found');

    await prisma.enrollment.update({
      where: { id: enrollmentId },
      data: { status: 'revoked' },
    });

    await writeAuditLog({
      actorId: req.auth!.sub,
      action: 'enrollment.revoked',
      entityType: 'enrollment',
      entityId: enrollmentId,
      ip: req.ip,
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/payments', async (_req, res, next) => {
  try {
    const payments = await prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        order: {
          select: {
            id: true,
            user: { select: { email: true, fullName: true } },
          },
        },
      },
    });

    res.status(200).json({
      payments: payments.map((p) => ({
        ...p,
        amountPaise: Number(p.amountPaise),
        feePaise: p.feePaise ? Number(p.feePaise) : null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-log', async (_req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { actor: { select: { email: true, fullName: true } } },
    });
    res.status(200).json({ logs });
  } catch (err) {
    next(err);
  }
});
