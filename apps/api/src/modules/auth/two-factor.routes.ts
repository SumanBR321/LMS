import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { verifyPassword } from '../../lib/crypto.js';
import { requireAuth, requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import { audit } from '../admin/audit.js';
import { checkAppCode, checkSecondFactor, encryptSecret, newRecoveryCodes, newSecret } from './two-factor.js';

/** Setting up two-step login. Works before it is set up, so it cannot sit behind `requireRole`. */
export const twoFactorRouter = Router();
twoFactorRouter.use(authLimiter, requireAuth, requireCsrf);

const password = z.string().min(1).max(128);
const code = z.string().trim().min(1).max(20);

async function loadAdmin(req: Request) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.auth!.sub } });
  if (user.role !== 'admin' || user.mustChangePassword) {
    throw new AppError(403, 'FORBIDDEN', 'Two-step login is for administrators');
  }
  return user;
}

async function assertPassword(user: { passwordHash: string }, input: string) {
  if (!(await verifyPassword(user.passwordHash, input))) {
    throw new AppError(400, 'INVALID_CREDENTIALS', 'The password is incorrect');
  }
}

/** Makes a new key. Nothing changes until a code from the app proves that it was saved. */
twoFactorRouter.post('/setup', async (req, res, next) => {
  try {
    const input = z.object({ password }).strict().parse(req.body);
    const user = await loadAdmin(req);
    await assertPassword(user, input.password);
    if (user.totpEnabledAt) {
      throw new AppError(409, 'TWO_FACTOR_ALREADY_ON', 'Two-step login is already on');
    }
    const { secret, url } = newSecret(user.email);
    await prisma.user.update({
      where: { id: user.id },
      data: { totpSecret: encryptSecret(secret) },
    });
    res.status(200).json({ secret, url });
  } catch (err) {
    next(err);
  }
});

twoFactorRouter.post('/enable', async (req, res, next) => {
  try {
    const input = z.object({ code }).strict().parse(req.body);
    const user = await loadAdmin(req);
    if (user.totpEnabledAt) {
      throw new AppError(409, 'TWO_FACTOR_ALREADY_ON', 'Two-step login is already on');
    }
    if (!(await checkAppCode(user, input.code.replace(/\s/g, '')))) {
      throw new AppError(400, 'TWO_FACTOR_INVALID', 'That code is not correct. Try the next one.');
    }
    const { codes, hashes } = newRecoveryCodes(user.id);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { totpEnabledAt: new Date(), recoveryCodes: hashes },
      });
      // Other devices logged in without a code, so they have to log in again.
      const current = await tx.refreshToken.findFirst({
        where: { id: req.auth!.sid, userId: user.id },
        select: { familyId: true },
      });
      await tx.refreshToken.updateMany({
        where: {
          userId: user.id,
          revokedAt: null,
          ...(current && { familyId: { not: current.familyId } }),
        },
        data: { revokedAt: new Date() },
      });
      await audit(tx, req, 'user.two_step_login_on', { type: 'user', id: user.id });
    });
    res.status(200).json({ recoveryCodes: codes });
  } catch (err) {
    next(err);
  }
});

twoFactorRouter.post('/disable', async (req, res, next) => {
  try {
    const input = z.object({ password, code }).strict().parse(req.body);
    const user = await loadAdmin(req);
    await assertPassword(user, input.password);
    if (!user.totpEnabledAt) {
      throw new AppError(409, 'TWO_FACTOR_OFF', 'Two-step login is already off');
    }
    if (!(await checkSecondFactor(user, input.code))) {
      throw new AppError(400, 'TWO_FACTOR_INVALID', 'That code is not correct or was already used');
    }
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { totpSecret: null, totpEnabledAt: null, recoveryCodes: [] },
      });
      await audit(tx, req, 'user.two_step_login_off', { type: 'user', id: user.id });
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
