import type { Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { hashToken } from '../../lib/crypto.js';
import { AppError } from '../../middleware/error.js';

/**
 * Slows down guessing one account's password from many addresses (SECURITY-RULES.md B-5). After five
 * wrong tries it locks for 1 minute, then 2, 4, 8 and at most 15. Addresses without an account
 * behave the same, so this does not reveal which ones exist.
 */
const keyOf = (email: string) => hashToken(`login:${email}`);

/** Counts an attempt as failed. Take it back with one of the functions below if it was not. */
export async function countLoginAttempt(email: string): Promise<void> {
  // One statement, so attempts at the same moment are all counted. While locked, nothing matches.
  const counted = await prisma.$queryRaw<unknown[]>`
    INSERT INTO "LoginThrottle" ("key", "failures") VALUES (${keyOf(email)}, 1)
    ON CONFLICT ("key") DO UPDATE SET
      "failures" = CASE WHEN "LoginThrottle"."updatedAt" < now() - interval '1 day'
        THEN 1 ELSE "LoginThrottle"."failures" + 1 END,
      "lockedUntil" = CASE WHEN "LoginThrottle"."updatedAt" >= now() - interval '1 day'
          AND "LoginThrottle"."failures" + 1 >= 5
        THEN now() + interval '1 minute'
          * least(15, power(2, least("LoginThrottle"."failures" + 1 - 5, 10))) END,
      "updatedAt" = now()
    WHERE "LoginThrottle"."lockedUntil" IS NULL OR "LoginThrottle"."lockedUntil" <= now()
    RETURNING "key"`;
  if (counted.length === 0) {
    throw new AppError(
      429,
      'LOGIN_LOCKED',
      'Too many wrong attempts. Wait up to 15 minutes, or reset your password.',
    );
  }
}

/** Takes back the attempt that was just counted. */
export async function forgiveLoginAttempt(email: string): Promise<void> {
  await prisma.loginThrottle.updateMany({
    where: { key: keyOf(email) },
    data: { failures: { decrement: 1 }, lockedUntil: null },
  });
}

export async function clearFailedLogins(
  email: string,
  tx: Prisma.TransactionClient = prisma,
): Promise<void> {
  await tx.loginThrottle.deleteMany({ where: { key: keyOf(email) } });
}

/** Counts older than a day are ignored anyway. */
export async function removeOldThrottles(): Promise<void> {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  await prisma.loginThrottle.deleteMany({ where: { updatedAt: { lt: dayAgo } } });
}
