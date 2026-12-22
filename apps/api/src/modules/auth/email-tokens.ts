import type { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { generateOpaqueToken, hashToken } from '../../lib/crypto.js';
import { sendEmail, type EmailContent } from '../../lib/email.js';
import { logger } from '../../lib/logger.js';
import { AppError } from '../../middleware/error.js';

export type EmailTokenPurpose = 'verify_email' | 'reset_password';

const RESEND_COOLDOWN_MS = 60_000;

const PURPOSES: Record<
  EmailTokenPurpose,
  { ttlMs: number; path: string; content: Omit<EmailContent, 'action'> & { label: string } }
> = {
  verify_email: {
    ttlMs: 24 * 60 * 60 * 1000,
    path: '/verify-email',
    content: {
      subject: 'Verify your email address',
      heading: 'Verify your email address',
      paragraphs: ['Confirm this email address to finish setting up your account.', 'This link expires in 24 hours.'],
      label: 'Verify email',
      footer: 'If you did not create this account, do not open the link. You can ignore this email.',
    },
  },
  reset_password: {
    ttlMs: 30 * 60 * 1000,
    path: '/reset-password',
    content: {
      subject: 'Reset your password',
      heading: 'Reset your password',
      paragraphs: ['We received a request to reset your password.', 'This link expires in 30 minutes and works once.'],
      label: 'Set a new password',
      footer: 'If you did not ask for this, ignore this email. Your password has not changed.',
    },
  },
};

/**
 * Issues a single-use link, replacing any earlier one, and emails it. At most one per minute per
 * account, so the endpoints cannot be used to flood an inbox. Never throws: call without awaiting.
 */
export async function sendTokenEmail(
  user: { id: string; email: string },
  purpose: EmailTokenPurpose,
): Promise<void> {
  const { ttlMs, path, content } = PURPOSES[purpose];
  try {
    const now = new Date();
    const recent = await prisma.emailToken.findFirst({
      where: {
        userId: user.id,
        purpose,
        createdAt: { gt: new Date(now.getTime() - RESEND_COOLDOWN_MS) },
      },
      select: { id: true },
    });
    if (recent) return;

    const rawToken = generateOpaqueToken();
    await prisma.$transaction([
      prisma.emailToken.updateMany({
        where: { userId: user.id, purpose, usedAt: null },
        data: { usedAt: now },
      }),
      prisma.emailToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(rawToken),
          purpose,
          expiresAt: new Date(now.getTime() + ttlMs),
        },
      }),
    ]);

    const url = new URL(path, env.APP_URL);
    url.searchParams.set('token', rawToken);
    const { label, ...rest } = content;
    await sendEmail(user.email, { ...rest, action: { label, url: url.toString() } });
  } catch (err) {
    logger.error({ err, userId: user.id, purpose }, 'Could not issue email token');
  }
}

/** Marks a token used and returns its owner. Throws if it is unknown, expired or already used. */
export async function consumeEmailToken(
  tx: Prisma.TransactionClient,
  rawToken: string,
  purpose: EmailTokenPurpose,
): Promise<string> {
  const tokenHash = hashToken(rawToken);
  const claimed = await tx.emailToken.updateMany({
    where: { tokenHash, purpose, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new AppError(400, 'INVALID_TOKEN', 'This link is invalid or has expired');
  }
  const { userId } = await tx.emailToken.findUniqueOrThrow({ where: { tokenHash } });
  return userId;
}
