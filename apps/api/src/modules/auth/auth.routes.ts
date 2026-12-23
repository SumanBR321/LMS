import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { adminTwoFactorRequired, env, isDeployed } from '../../config/env.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import { requireAuth, requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  signAccessToken,
  verifyPassword,
} from '../../lib/crypto.js';
import { consumeEmailToken, sendTokenEmail } from './email-tokens.js';
import { clearFailedLogins, countLoginAttempt, forgiveLoginAttempt } from './login-throttle.js';
import { checkSecondFactor } from './two-factor.js';

export const authRouter = Router();

function setSessionCookies(res: Response, accessToken: string, refreshToken: string) {
  const cookieDomain = env.COOKIE_DOMAIN === 'localhost' ? undefined : env.COOKIE_DOMAIN;

  res.cookie('access_token', accessToken, {
    httpOnly: true,
    secure: isDeployed,
    sameSite: 'lax',
    domain: cookieDomain,
    path: '/',
    maxAge: 15 * 60 * 1000,
  });

  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure: isDeployed,
    sameSite: 'lax',
    domain: cookieDomain,
    path: '/api/v1/auth',
    maxAge: 14 * 24 * 60 * 60 * 1000,
  });

  res.cookie('csrf_token', generateOpaqueToken(), {
    httpOnly: false,
    secure: isDeployed,
    sameSite: 'lax',
    domain: cookieDomain,
    path: '/',
    maxAge: 14 * 24 * 60 * 60 * 1000,
  });
}

function clearSessionCookies(res: Response) {
  const cookieDomain = env.COOKIE_DOMAIN === 'localhost' ? undefined : env.COOKIE_DOMAIN;
  res.clearCookie('access_token', { domain: cookieDomain, path: '/' });
  res.clearCookie('refresh_token', { domain: cookieDomain, path: '/api/v1/auth' });
  res.clearCookie('csrf_token', { domain: cookieDomain, path: '/' });
}

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().toLowerCase(),
    phone: z.string().trim().regex(/^[0-9]{10}$/, 'Phone must be 10 digits'),
    password: z.string().min(10).max(128),
  })
  .strict();

authRouter.post('/register', authLimiter, async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    // Hash first in every case so response time does not reveal whether the account exists.
    const passwordHash = await hashPassword(input.password);
    const details = { fullName: input.fullName, phone: input.phone, passwordHash };

    const created = await prisma.user.createMany({
      data: { ...details, email: input.email, role: 'learner', status: 'pending' },
      skipDuplicates: true,
    });
    const user = await prisma.user.findUniqueOrThrow({ where: { email: input.email } });

    if (user.status === 'pending' && !user.emailVerifiedAt) {
      if (created.count === 0) {
        // Nobody has proved they own this address yet. Without this, a stranger could register it
        // first and keep a working password after the real owner verifies.
        await prisma.$transaction([
          prisma.user.updateMany({
            where: { id: user.id, status: 'pending', emailVerifiedAt: null },
            data: details,
          }),
          prisma.refreshToken.updateMany({
            where: { userId: user.id, revokedAt: null },
            data: { revokedAt: new Date() },
          }),
        ]);
      }
      void sendTokenEmail(user, 'verify_email');
    }

    // Generic response prevents account enumeration (SECURITY-RULES.md Part B-5)
    res.status(201).json({
      message: 'If this email is eligible, a verification link has been sent.',
    });
  } catch (err) {
    next(err);
  }
});

const loginSchema = z
  .object({
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(1).max(128),
    /** From the authenticator app, or a recovery code. */
    code: z.string().trim().min(1).max(20).optional(),
  })
  .strict();

const dummyHash = hashPassword(generateOpaqueToken());

authRouter.post('/login', authLimiter, async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    // Counted before checking, so many guesses sent at once cannot slip through.
    await countLoginAttempt(input.email);
    const user = await prisma.user.findUnique({ where: { email: input.email } });

    // Verify against a dummy hash for unknown emails so both cases take the same time.
    const passwordOk = await verifyPassword(user?.passwordHash ?? (await dummyHash), input.password);
    if (!user || !passwordOk) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    if (user.status === 'suspended') {
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Account is suspended');
    }

    if (user.totpEnabledAt) {
      if (!input.code) {
        // Not a wrong guess. Only this one attempt is taken back, never earlier wrong codes.
        await forgiveLoginAttempt(input.email);
        throw new AppError(401, 'TWO_FACTOR_REQUIRED', 'Enter the code from your authenticator app');
      }
      if (!(await checkSecondFactor(user, input.code))) {
        throw new AppError(401, 'TWO_FACTOR_INVALID', 'That code is not correct or was already used');
      }
    }
    await clearFailedLogins(input.email);

    const familyId = crypto.randomUUID();
    const rawRefresh = generateOpaqueToken();
    const session = await prisma.refreshToken.create({
      data: {
        userId: user.id,
        familyId,
        tokenHash: hashToken(rawRefresh),
        expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        ip: req.ip,
        userAgent: req.header('user-agent') ?? null,
      },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const accessToken = signAccessToken({ sub: user.id, role: user.role, sid: session.id });
    setSessionCookies(res, accessToken, rawRefresh);

    res.status(200).json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        status: user.status,
        mustChangePassword: user.mustChangePassword,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.refresh_token as string | undefined;
    if (!rawRefresh) {
      throw new AppError(401, 'UNAUTHORIZED', 'Missing refresh token');
    }

    const tokenHash = hashToken(rawRefresh);
    const existing = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, role: true, status: true } } },
    });

    if (!existing) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid refresh token');
    }

    // Reuse detection: if a rotated/revoked token is replayed, revoke the entire family
    if (existing.revokedAt || existing.replacedBy) {
      await prisma.refreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      clearSessionCookies(res);
      throw new AppError(401, 'TOKEN_REUSE_DETECTED', 'Session revoked due to token reuse');
    }

    if (existing.expiresAt < new Date() || existing.user.status === 'suspended') {
      clearSessionCookies(res);
      throw new AppError(401, 'UNAUTHORIZED', 'Session expired or suspended');
    }

    const nextRawRefresh = generateOpaqueToken();
    const nextToken = await prisma.$transaction(async (tx) => {
      const created = await tx.refreshToken.create({
        data: {
          userId: existing.userId,
          familyId: existing.familyId,
          tokenHash: hashToken(nextRawRefresh),
          expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          ip: req.ip,
          userAgent: req.header('user-agent') ?? null,
        },
      });
      // Conditional claim: two concurrent refreshes must not both rotate the same token.
      const claimed = await tx.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: new Date(), replacedBy: created.id },
      });
      if (claimed.count !== 1) {
        throw new AppError(401, 'UNAUTHORIZED', 'Refresh token already used');
      }
      return created;
    });

    const accessToken = signAccessToken({
      sub: existing.user.id,
      role: existing.user.role,
      sid: nextToken.id,
    });
    setSessionCookies(res, accessToken, nextRawRefresh);

    res.status(200).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireCsrf, async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.refresh_token as string | undefined;
    if (rawRefresh) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: hashToken(rawRefresh), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    clearSessionCookies(res);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout-all', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    await prisma.refreshToken.updateMany({
      where: { userId: req.auth!.sub, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    clearSessionCookies(res);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.sub },
      select: {
        id: true,
        email: true,
        phone: true,
        fullName: true,
        role: true,
        status: true,
        emailVerifiedAt: true,
        mustChangePassword: true,
        announcementEmails: true,
        sessionEmails: true,
        deletionRequestedAt: true,
        totpEnabledAt: true,
      },
    });
    if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    const { totpEnabledAt, ...fields } = user;
    res.status(200).json({
      user: {
        ...fields,
        twoFactorEnabled: totpEnabledAt !== null,
        twoFactorSetupRequired: user.role === 'admin' && adminTwoFactorRequired && !totpEnabledAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

const emailOnlySchema = z.object({ email: z.string().trim().email().toLowerCase() }).strict();

authRouter.post('/forgot-password', authLimiter, async (req, res, next) => {
  try {
    const { email } = emailOnlySchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (user && user.status !== 'suspended') void sendTokenEmail(user, 'reset_password');

    res.status(200).json({
      message: 'If an account exists for that email, a password reset link has been sent.',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/resend-verification', authLimiter, async (req, res, next) => {
  try {
    const { email } = emailOnlySchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (user?.status === 'pending' && !user.emailVerifiedAt) {
      void sendTokenEmail(user, 'verify_email');
    }

    res.status(200).json({
      message: 'If this email is eligible, a verification link has been sent.',
    });
  } catch (err) {
    next(err);
  }
});

const resetPasswordSchema = z
  .object({ token: z.string().min(32).max(128), password: z.string().min(10).max(128) })
  .strict();

authRouter.post('/reset-password', authLimiter, async (req, res, next) => {
  try {
    const { token, password } = resetPasswordSchema.parse(req.body);
    const passwordHash = await hashPassword(password);

    await prisma.$transaction(async (tx) => {
      const userId = await consumeEmailToken(tx, token, 'reset_password');
      const { email } = await tx.user.update({
        where: { id: userId },
        data: { passwordHash, mustChangePassword: false },
      });
      await clearFailedLogins(email, tx);
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    res.status(200).json({ message: 'Password updated' });
  } catch (err) {
    next(err);
  }
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(10).max(128),
  })
  .strict();

authRouter.post('/change-password', authLimiter, requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.auth!.sub } });

    if (!(await verifyPassword(user.passwordHash, currentPassword))) {
      throw new AppError(400, 'INVALID_CREDENTIALS', 'Current password is incorrect');
    }
    if (currentPassword === newPassword) {
      throw new AppError(400, 'PASSWORD_UNCHANGED', 'Choose a different password');
    }

    const now = new Date();
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
      prisma.emailToken.updateMany({
        where: { userId: user.id, purpose: 'reset_password', usedAt: null },
        data: { usedAt: now },
      }),
    ]);

    clearSessionCookies(res);
    res.status(200).json({ message: 'Password updated. Please sign in again.' });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/verify-email', authLimiter, async (req, res, next) => {
  try {
    const { token } = z.object({ token: z.string().min(32).max(128) }).strict().parse(req.body);

    await prisma.$transaction(async (tx) => {
      const userId = await consumeEmailToken(tx, token, 'verify_email');
      await tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
      // Only pending accounts become active; verifying must not lift a suspension.
      await tx.user.updateMany({
        where: { id: userId, status: 'pending' },
        data: { status: 'active' },
      });
    });

    res.status(200).json({ message: 'Email verified' });
  } catch (err) {
    next(err);
  }
});
