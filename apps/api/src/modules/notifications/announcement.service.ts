import type { Announcement, Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { sendEmail } from '../../lib/email.js';
import { logger } from '../../lib/logger.js';

/** Emails sent per round, and how often one is tried before giving up. */
const BATCH = 20;
const MAX_ATTEMPTS = 5;
const CHUNK = 1000;

type Audience = Pick<Announcement, 'audience' | 'audienceId'>;

/** Who sees an announcement. Suspended learners do not. */
function receives({ audience, audienceId }: Audience): Prisma.UserWhereInput {
  const learner = { role: 'learner', status: { not: 'suspended' } } satisfies Prisma.UserWhereInput;
  if (audience === 'all') return learner;
  // A missing id must never match everyone.
  if (!audienceId) return { id: { in: [] } };
  if (audience === 'bundle') {
    const items = { some: { itemType: 'bundle', itemId: audienceId } };
    return { ...learner, orders: { some: { status: 'paid', items } } };
  }
  return {
    ...learner,
    enrollments: {
      some: {
        courseId: audienceId,
        status: { in: ['active', 'completed'] },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    },
  };
}

/** Only confirmed addresses, and only people who did not turn these emails off. */
const wantsEmail = { announcementEmails: true, emailVerifiedAt: { not: null } } as const;

export async function countAudience(audience: Audience) {
  const where = receives(audience);
  const [people, emails] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.count({ where: { AND: [where, wantsEmail] } }),
  ]);
  return { people, emails };
}

/**
 * Puts an announcement on everyone's notifications page and lines its emails up. The caller holds a
 * lock on the announcement, so it is sent once. People who join later do not get it.
 */
export async function publish(tx: Prisma.TransactionClient, announcement: Announcement) {
  const now = new Date();
  const people = await tx.user.findMany({
    where: receives(announcement),
    select: { id: true, announcementEmails: true, emailVerifiedAt: true },
  });
  for (let i = 0; i < people.length; i += CHUNK) {
    await tx.notification.createMany({
      data: people.slice(i, i + CHUNK).map((user) => ({
        userId: user.id,
        announcementId: announcement.id,
        title: announcement.title,
        body: announcement.body,
        createdAt: now,
        emailDueAt:
          announcement.sendEmail && user.announcementEmails && user.emailVerifiedAt ? now : null,
      })),
    });
  }
  return tx.announcement.update({
    where: { id: announcement.id },
    data: { sentAt: now },
  });
}

/** Large audiences need longer than Prisma's usual five seconds. */
export const PUBLISH_TIMEOUT = { timeout: 60_000 };

/** Sends scheduled announcements whose time has come. */
export async function publishDue(): Promise<void> {
  for (;;) {
    const sent = await prisma.$transaction(async (tx) => {
      // SKIP LOCKED lets several copies of the API run without sending anything twice.
      const [due] = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Announcement" WHERE "sentAt" IS NULL AND "publishAt" <= now()
        ORDER BY "publishAt" LIMIT 1 FOR UPDATE SKIP LOCKED`;
      if (!due) return false;
      await publish(tx, await tx.announcement.findUniqueOrThrow({ where: { id: due.id } }));
      return true;
    }, PUBLISH_TIMEOUT);
    if (!sent) return;
  }
}

/**
 * Sends waiting announcement emails until none are due. Each is claimed first and tried again later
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
        emailAttempts: true,
        user: { select: { email: true, status: true, announcementEmails: true } },
      },
    });
    for (const { id, title, body, emailAttempts, user } of rows) {
      // They may have turned these emails off, or been suspended, since it was announced.
      const wanted = user.announcementEmails && user.status !== 'suspended';
      const sent = wanted && (await sendEmail(user.email, toEmail(title, body ?? '')));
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

const toEmail = (title: string, body: string) => ({
  subject: title,
  heading: title,
  paragraphs: body.split(/\s*\n\s*/).filter(Boolean),
  action: { label: 'Open notifications', url: new URL('/notifications', env.APP_URL).toString() },
  footer: `You get this email because you have an account with us. To stop these emails, turn them off at ${new URL('/settings', env.APP_URL)}`,
});

/** Checks for due announcements and emails every 15 seconds. Returns a function that stops it. */
export function startAnnouncementWorker(): () => void {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await publishDue();
      await sendDueEmails();
    } catch (err) {
      logger.error({ err }, 'Announcements could not be sent, trying again shortly');
    } finally {
      running = false;
    }
  }, 15_000);
  return () => clearInterval(timer);
}
