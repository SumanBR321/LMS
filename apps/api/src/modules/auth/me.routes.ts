import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireAuth, requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';

/** The signed-in user's own profile and sessions. Every query is scoped to `req.auth.sub`. */
export const meRouter = Router();

const profileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    phone: z.string().trim().regex(/^[0-9]{10}$/, 'Phone must be 10 digits'),
  })
  .strict();

meRouter.put('/profile', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const { fullName, phone } = profileSchema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: req.auth!.sub },
      data: { fullName, phone },
      select: { fullName: true, phone: true },
    });
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
});

/** Refresh tokens rotate, so a session is a token family; at most one token in it is live. */
async function currentFamilyId(userId: string, sid: string): Promise<string | undefined> {
  const token = await prisma.refreshToken.findFirst({
    where: { id: sid, userId },
    select: { familyId: true },
  });
  return token?.familyId;
}

meRouter.get('/sessions', requireAuth, async (req, res, next) => {
  try {
    const { sub: userId, sid } = req.auth!;
    const [familyId, tokens] = await Promise.all([
      currentFamilyId(userId, sid),
      prisma.refreshToken.findMany({
        where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: { id: true, familyId: true, userAgent: true, ip: true, createdAt: true },
      }),
    ]);
    res.status(200).json({
      sessions: tokens.map((t) => ({
        id: t.id,
        userAgent: t.userAgent,
        ip: t.ip,
        lastActiveAt: t.createdAt,
        current: t.familyId === familyId,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/** Signs out every other device. */
meRouter.delete('/sessions', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const { sub: userId, sid } = req.auth!;
    const familyId = await currentFamilyId(userId, sid);
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null, ...(familyId ? { familyId: { not: familyId } } : {}) },
      data: { revokedAt: new Date() },
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

meRouter.delete('/sessions/:id', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const userId = req.auth!.sub;
    const familyId = await currentFamilyId(userId, id);
    if (!familyId) throw new AppError(404, 'SESSION_NOT_FOUND', 'Session not found');
    await prisma.refreshToken.updateMany({
      where: { userId, familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
