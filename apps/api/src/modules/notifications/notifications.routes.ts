import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { pageOf, pageSchema } from '../../lib/paging.js';
import { requireAuth, requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';

/** The signed-in user's own notifications. Every query is scoped to `req.auth.sub`. */
export const notificationsRouter = Router();

notificationsRouter.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const { show, ...paging } = pageSchema
      .extend({ show: z.enum(['unread']).optional() })
      .parse(req.query);
    const own = { userId: req.auth!.sub };
    const where = show ? { ...own, readAt: null } : own;
    const [total, unread, notifications] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { ...own, readAt: null } }),
      prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
        select: {
          id: true,
          title: true,
          body: true,
          link: true,
          linkLabel: true,
          readAt: true,
          createdAt: true,
        },
      }),
    ]);
    res.status(200).json({ notifications, unread, total, ...paging });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.get('/notifications/unread', requireAuth, async (req, res, next) => {
  try {
    const unread = await prisma.notification.count({ where: { userId: req.auth!.sub, readAt: null } });
    res.status(200).json({ unread });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.put('/notifications/read', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.auth!.sub, readAt: null },
      data: { readAt: new Date() },
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

notificationsRouter.put('/notifications/:id/read', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const where = { id: z.string().uuid().parse(req.params.id), userId: req.auth!.sub };
    if ((await prisma.notification.count({ where })) === 0) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
    }
    await prisma.notification.updateMany({
      where: { ...where, readAt: null },
      data: { readAt: new Date() },
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
