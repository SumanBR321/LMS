import type { Notification, Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { emailReady, sendEmail } from '../../lib/email.js';

/** Emails sent per round, and how often one is tried before giving up. */
const BATCH = 20;
const MAX_ATTEMPTS = 5;

interface Message {
  title: string;
  body: string;
  /** A path on this website. */
  link: string;
  linkLabel: string;
}

/**
 * Tells one person something about their own account, on their notifications page and by email.
 * Pass the transaction that makes the change, so they hear about it exactly once.
 */
export async function notify(
  tx: Prisma.TransactionClient,
  userId: string,
  message: Message,
): Promise<void> {
  const { emailVerifiedAt } = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: { emailVerifiedAt: true },
  });
  await tx.notification.create({
    data: {
      ...message,
      userId,
      // Never to an address nobody has confirmed.
      emailDueAt: emailReady && emailVerifiedAt ? new Date() : null,
    },
  });
}

/**
 * Background job: sends waiting emails until none are due. Each is claimed first and tried again later
 * if sending fails or the API stops half-way, with a longer wait every time.
 */
export async function sendDueEmails(): Promise<void> {
  for (;;) {
    const claimed = await prisma.$queryRaw<{ id: string }[]>`
      UPDATE "Notification"
      SET "emailAttempts" = "emailAttempts" + 1,
          "emailDueAt" = now() + interval '10 minutes' * ("emailAttempts" + 1)
      WHERE "id" IN (
        SELECT "id" FROM "Notification" WHERE "emailDueAt" <= now()
        ORDER BY "emailDueAt" LIMIT ${BATCH} FOR UPDATE SKIP LOCKED
      ) RETURNING "id"`;
    if (claimed.length === 0) return;

    const rows = await prisma.notification.findMany({
      where: { id: { in: claimed.map((c) => c.id) } },
      select: {
        id: true,
        title: true,
        body: true,
        link: true,
        linkLabel: true,
        announcementId: true,
        emailAttempts: true,
        user: { select: { email: true, status: true, announcementEmails: true } },
      },
    });
    for (const { id, emailAttempts, user, ...notification } of rows) {
      // They may have turned announcements off, or been suspended, in the meantime.
      const wanted =
        user.status !== 'suspended' && (!notification.announcementId || user.announcementEmails);
      const sent = wanted && (await sendEmail(user.email, toEmail(notification)));
      if (sent || !wanted || emailAttempts >= MAX_ATTEMPTS) {
        // updateMany, because the announcement may have been deleted meanwhile.
        await prisma.notification.updateMany({
          where: { id },
          data: { emailDueAt: null, ...(sent && { emailedAt: new Date() }) },
        });
      }
    }
  }
}

type Content = Pick<
  Notification,
  'title' | 'body' | 'link' | 'linkLabel' | 'announcementId'
>;

const toEmail = ({ title, body, link, linkLabel, announcementId }: Content) => ({
  subject: title,
  heading: title,
  paragraphs: (body ?? '').split(/\s*\n\s*/).filter(Boolean),
  action: {
    label: linkLabel ?? 'Open notifications',
    url: new URL(link ?? '/notifications', env.APP_URL).toString(),
  },
  footer: announcementId
    ? `You get this email because you have an account with us. To stop these emails, turn them off at ${new URL('/settings', env.APP_URL)}`
    : 'You get this email because it is about your account or your purchase.',
});
