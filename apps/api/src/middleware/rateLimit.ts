import type { Request } from 'express';
import rateLimit from 'express-rate-limit';
import { verifyAccessToken } from '../lib/crypto.js';

/**
 * Signed-in people are counted one by one, so a classroom behind one internet connection does not
 * use up a shared limit. A made-up token fails its signature check and counts for the address.
 */
function personOrAddress(req: Request): string {
  try {
    return `user:${verifyAccessToken(String(req.cookies?.access_token)).sub}`;
  } catch {
    return req.ip ?? 'unknown';
  }
}

export const defaultApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  keyGenerator: personOrAddress,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests, please try again shortly.',
    },
  },
});

/**
 * Public course pages are rendered by the website's server, so many visitors share its one address.
 * They get their own, higher limit, which also keeps them from using up anyone's general limit.
 */
export const catalogLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests, please try again shortly.',
    },
  },
});

/**
 * Trying coupon codes and creating orders, counted per signed-in user: guessing codes stays slow
 * without blocking other people on the same network. Use after `requireAuth`.
 */
export const checkoutLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => req.auth!.sub,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many attempts, please try again in a few minutes.',
    },
  },
});

/** The public contact form: enough for a person, too few for a spammer. */
export const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'You have sent several messages already. Please try again in an hour.',
    },
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts, please try again later.',
    },
  },
});
