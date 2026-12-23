import crypto from 'node:crypto';
import type { User } from '@prisma/client';
import { Secret, TOTP } from 'otpauth';
import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { hashToken } from '../../lib/crypto.js';
import { logger } from '../../lib/logger.js';

/** Two-step login with an authenticator app (TOTP), and recovery codes for when the phone is lost. */

const STEP_SEC = 30;
const RECOVERY_CODES = 8;
// No 0, O, 1, I or L, because people write these codes down.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const key = Buffer.from(
  crypto.hkdfSync('sha256', env.REFRESH_TOKEN_PEPPER, '', 'jaskron two-factor secret', 32),
);

export function encryptSecret(secret: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url')).join('.');
}

function decryptSecret(value: string): string {
  const [iv, tag, data] = value.split('.').map((part) => Buffer.from(part, 'base64url'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv!, { authTagLength: 16 });
  decipher.setAuthTag(tag!);
  return Buffer.concat([decipher.update(data!), decipher.final()]).toString('utf8');
}

const totpFor = (secret: string, label: string) =>
  new TOTP({ issuer: 'JASKRON Learn', label, secret: Secret.fromBase32(secret), period: STEP_SEC });

export function newSecret(email: string) {
  const secret = new Secret({ size: 20 }).base32;
  return { secret, url: totpFor(secret, email).toString() };
}

type Account = Pick<User, 'id' | 'email' | 'totpSecret'>;

/** Accepts a current code once. Allows for a phone clock that is up to 30 seconds off. */
export async function checkAppCode(user: Account, code: string): Promise<boolean> {
  if (!user.totpSecret || !/^\d{6}$/.test(code)) return false;
  let secret;
  try {
    secret = decryptSecret(user.totpSecret);
  } catch {
    // Happens after REFRESH_TOKEN_PEPPER was changed. See the README on resetting two-step login.
    logger.error({ userId: user.id }, 'Two-step login key cannot be read');
    return false;
  }
  const now = Date.now();
  const delta = totpFor(secret, user.email).validate({ token: code, window: 1, timestamp: now });
  if (delta === null) return false;
  const step = Math.floor(now / 1000 / STEP_SEC) + delta;
  const used = await prisma.user.updateMany({
    where: { id: user.id, totpLastStep: { lt: step } },
    data: { totpLastStep: step },
  });
  return used.count === 1;
}

const hashRecoveryCode = (userId: string, code: string) => hashToken(`recovery:${userId}:${code}`);

/** Codes to show once, and the hashes to keep. */
export function newRecoveryCodes(userId: string) {
  const codes = Array.from({ length: RECOVERY_CODES }, () =>
    Array.from({ length: 10 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''),
  );
  return {
    codes: codes.map((c) => `${c.slice(0, 5)}-${c.slice(5)}`),
    hashes: codes.map((c) => hashRecoveryCode(userId, c)),
  };
}

/** Accepts a code from the app, or a recovery code, each only once. */
export async function checkSecondFactor(user: Account, input: string): Promise<boolean> {
  const code = input.replace(/[\s-]/g, '').toUpperCase();
  if (/^\d{6}$/.test(code)) return checkAppCode(user, code);
  const hash = hashRecoveryCode(user.id, code);
  const used = await prisma.$executeRaw`
    UPDATE "User" SET "recoveryCodes" = array_remove("recoveryCodes", ${hash})
    WHERE "id" = ${user.id}::uuid AND ${hash} = ANY("recoveryCodes")`;
  return used === 1;
}
