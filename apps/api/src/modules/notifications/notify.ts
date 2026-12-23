import type { Notification, Prisma, User } from '@prisma/client';
import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { emailReady, sendEmail } from '../../lib/email.js';

/** Emails sent per round, and how often one is tried before giving up. */
const BATCH = 20;
const MAX_ATTEMPTS = 5;
/** Notifications saved per statement. */
const CHUNK = 1000;

export const activeLearner = {
  role: 'learner',
  status: { not: 'suspended' },
} satisfies Prisma.UserWhereInput;

/** Everyone who can open a course now. */
export const learnersOf = (courseId: string): Prisma.UserWhereInput => ({
  ...activeLearner,
  enrollments: {
    some: {
      courseId,
      status: { in: ['active', 'completed'] },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
  },
});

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

/** Tells many people the same thing. Only those who want this kind of email also get one. */
export async function notifyMany(
  tx: Prisma.TransactionClient,
  who: Prisma.UserWhereInput,
  {
    byEmail,
    ...message
  }: Pick<Prisma.NotificationCreateManyInput, 'title' | 'body' | 'link' | 'linkLabel' | 'announcementId'> & {
    kind: 'announcement' | 'session';
    byEmail: boolean;
  },
): Promise<void> {
  const now = new Date();
  const people = await tx.user.findMany({
    where: who,
    select: { id: true, emailVerifiedAt: true, announcementEmails: true, sessionEmails: true },
  });
  for (let i = 0; i < people.length; i += CHUNK) {
    await tx.notification.createMany({
      data: people.slice(i, i + CHUNK).map((user) => ({
        ...message,
        userId: user.id,
        createdAt: now,
        emailDueAt: byEmail && user.emailVerifiedAt && wantsEmail(message.kind, user) ? now : null,
      })),
    });
  }
}

type Preferences = Pick<User, 'announcementEmails' | 'sessionEmails'>;

/** Emails about someone's own account or purchase cannot be turned off. */
function wantsEmail(kind: string, user: Preferences): boolean {
  if (kind === 'announcement') return user.announcementEmails;
  if (kind === 'session') return user.sessionEmails;
  return true;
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
        kind: true,
        emailAttempts: true,
        user: {
          select: { email: true, status: true, announcementEmails: true, sessionEmails: true },
        },
      },
    });
    for (const { id, emailAttempts, user, ...notification } of rows) {
      // They may have turned these emails off, or been suspended, in the meantime.
      const wanted = user.status !== 'suspended' && wantsEmail(notification.kind, user);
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

type Content = Pick<Notification, 'title' | 'body' | 'link' | 'linkLabel' | 'kind'>;

const toEmail = ({ title, body, link, linkLabel, kind }: Content) => ({
  subject: title,
  heading: title,
  paragraphs: (body ?? '').split(/\s*\n\s*/).filter(Boolean),
  action: {
    label: linkLabel ?? 'Open notifications',
    url: new URL(link ?? '/notifications', env.APP_URL).toString(),
  },
  footer:
    kind === 'account'
      ? 'You get this email because it is about your account or your purchase.'
      : `You get this email because you have an account with us. To stop these emails, turn them off at ${new URL('/settings', env.APP_URL)}`,
});
