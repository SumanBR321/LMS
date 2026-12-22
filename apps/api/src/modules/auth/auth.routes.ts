import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { env } from '../../config/env.js';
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

export const authRouter = Router();

// Plain HTTP is only used on a developer machine; staging must get Secure cookies too.
const secureCookies = env.NODE_ENV === 'production' || env.NODE_ENV === 'staging';

function setSessionCookies(res: Response, accessToken: string, refreshToken: string) {
  const cookieDomain = env.COOKIE_DOMAIN === 'localhost' ? undefined : env.COOKIE_DOMAIN;

  res.cookie('access_token', accessToken, {
    httpOnly: true,
    secure: secureCookies,
    sameSite: 'lax',
    domain: cookieDomain,
    path: '/',
    maxAge: 15 * 60 * 1000,
  });

  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure: secureCookies,
    sameSite: 'lax',
    domain: cookieDomain,
    path: '/api/v1/auth',
    maxAge: 14 * 24 * 60 * 60 * 1000,
  });

  res.cookie('csrf_token', generateOpaqueToken(), {
    httpOnly: false,
    secure: secureCookies,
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
    const existing = await prisma.user.findUnique({ where: { email: input.email } });

    if (!existing) {
      const passwordHash = await hashPassword(input.password);
      const user = await prisma.user.create({
        data: {
          email: input.email,
          phone: input.phone,
          fullName: input.fullName,
          passwordHash,
          role: 'learner',
          status: 'pending',
        },
      });

      const rawToken = generateOpaqueToken();
      await prisma.emailToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(rawToken),
          purpose: 'verify_email',
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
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
  })
  .strict();

authRouter.post('/login', authLimiter, async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: input.email } });

    if (!user || !(await verifyPassword(user.passwordHash, input.password))) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    if (user.status === 'suspended') {
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Account is suspended');
    }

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
      },
    });
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
});

authRouter.post(
  '/forgot-password',
  authLimiter,
  async (req, res, next) => {
    try {
      const { email } = z.object({ email: z.string().trim().email().toLowerCase() }).strict().parse(req.body);
      const user = await prisma.user.findUnique({ where: { email } });
      if (user) {
        await prisma.emailToken.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(generateOpaqueToken()),
            purpose: 'reset_password',
            expiresAt: new Date(Date.now() + 30 * 60 * 1000),
          },
        });
      }
      res.status(200).json({
        message: 'If an account exists for that email, a password reset link has been sent.',
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post('/reset-password', authLimiter, async (req, res, next) => {
  try {
    const { token, password } = z
      .object({ token: z.string().min(32), password: z.string().min(10).max(128) })
      .strict()
      .parse(req.body);

    const record = await prisma.emailToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!record || record.purpose !== 'reset_password' || record.usedAt || record.expiresAt < new Date()) {
      throw new AppError(400, 'INVALID_TOKEN', 'Reset token is invalid or expired');
    }

    const passwordHash = await hashPassword(password);
    await prisma.$transaction([
      prisma.user.update({ where: { id: record.userId }, data: { passwordHash, mustChangePassword: false } }),
      prisma.emailToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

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
    const { token } = z.object({ token: z.string().min(32) }).strict().parse(req.body);
    const record = await prisma.emailToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!record || record.purpose !== 'verify_email' || record.usedAt || record.expiresAt < new Date()) {
      throw new AppError(400, 'INVALID_TOKEN', 'Verification token is invalid or expired');
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: new Date(), status: 'active' },
      }),
      prisma.emailToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    ]);

    res.status(200).json({ message: 'Email verified' });
  } catch (err) {
    next(err);
  }
});
