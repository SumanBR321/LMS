import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { audit } from './audit.js';
import { contains, id, pageOf, searchSchema } from './fields.js';

/** Contact form messages. Mounted under the admin router, which requires an administrator session. */
export const adminMessagesRouter = Router();
adminMessagesRouter.use(requireCsrf);

async function findMessage(tx: Prisma.TransactionClient, rawId: unknown) {
  const message = await tx.contactMessage.findUnique({ where: { id: id.parse(rawId) } });
  if (!message) throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Message not found');
  return message;
}

adminMessagesRouter.get('/messages', async (req, res, next) => {
  try {
    const { q, status, ...paging } = searchSchema
      .extend({ status: z.enum(['new', 'handled']).optional() })
      .parse(req.query);
    const where: Prisma.ContactMessageWhereInput = {
      ...(status && { handledAt: status === 'new' ? null : { not: null } }),
      ...(q && { OR: [{ name: contains(q) }, { email: contains(q) }, { message: contains(q) }] }),
    };
    const [total, messages] = await Promise.all([
      prisma.contactMessage.count({ where }),
      prisma.contactMessage.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
      }),
    ]);
    res.status(200).json({ messages, total, ...paging });
  } catch (err) {
    next(err);
  }
});

adminMessagesRouter.put('/messages/:id', async (req, res, next) => {
  try {
    const { handled } = z.object({ handled: z.boolean() }).strict().parse(req.body);
    await prisma.$transaction(async (tx) => {
      const message = await findMessage(tx, req.params.id);
      if (handled === (message.handledAt !== null)) return;
      await tx.contactMessage.update({
        where: { id: message.id },
        data: { handledAt: handled ? new Date() : null },
      });
      await audit(tx, req, handled ? 'message.handled' : 'message.reopened', {
        type: 'message',
        id: message.id,
      });
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

adminMessagesRouter.delete('/messages/:id', async (req, res, next) => {
  try {
    await prisma.$transaction(async (tx) => {
      const message = await findMessage(tx, req.params.id);
      await tx.contactMessage.delete({ where: { id: message.id } });
      await audit(tx, req, 'message.deleted', { type: 'message', id: message.id });
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
