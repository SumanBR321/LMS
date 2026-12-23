import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../db/prisma.js';
import { adminTwoFactorRequired, env } from '../config/env.js';
import { verifyAccessToken, type AccessTokenClaims } from '../lib/crypto.js';
import { AppError } from './error.js';

declare global {
  namespace Express {
    interface Request {
      auth?: AccessTokenClaims & { mustChangePassword: boolean; twoFactorEnabled: boolean };
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = req.cookies?.access_token as string | undefined;
  if (!token) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    return;
  }

  let claims: AccessTokenClaims;
  try {
    claims = verifyAccessToken(token);
  } catch {
    next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired session'));
    return;
  }

  let user;
  try {
    user = await prisma.user.findUnique({
      where: { id: claims.sub },
      select: { id: true, role: true, status: true, mustChangePassword: true, totpEnabledAt: true },
    });
  } catch (err) {
    // Express 4 does not catch async rejections; without this a DB outage crashes the process.
    next(err);
    return;
  }

  if (!user || user.status === 'suspended') {
    next(new AppError(403, 'ACCOUNT_SUSPENDED', 'Account is suspended or unavailable'));
    return;
  }

  req.auth = {
    sub: user.id,
    role: user.role,
    sid: claims.sid,
    mustChangePassword: user.mustChangePassword,
    twoFactorEnabled: user.totpEnabledAt !== null,
  };
  next();
}

export function requireRole(...allowedRoles: AccessTokenClaims['role'][]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions'));
      return;
    }
    if (req.auth.mustChangePassword) {
      next(new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'Change your password to continue'));
      return;
    }
    if (req.auth.role === 'admin' && adminTwoFactorRequired && !req.auth.twoFactorEnabled) {
      next(new AppError(403, 'TWO_FACTOR_SETUP_REQUIRED', 'Set up two-step login to continue'));
      return;
    }
    next();
  };
}

export function requireCsrf(req: Request, _res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    next();
    return;
  }

  const origin = req.header('origin');
  if (origin && origin !== env.APP_URL) {
    next(new AppError(403, 'CSRF_ORIGIN_MISMATCH', 'Invalid request origin'));
    return;
  }

  const cookieToken = req.cookies?.csrf_token as string | undefined;
  const headerToken = req.header('x-csrf-token');
  if (!cookieToken || !headerToken) {
    next(new AppError(403, 'CSRF_INVALID', 'Missing CSRF token'));
    return;
  }

  const a = Buffer.from(cookieToken);
  const b = Buffer.from(headerToken);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    next(new AppError(403, 'CSRF_INVALID', 'Invalid CSRF token'));
    return;
  }

  next();
}
