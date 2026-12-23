import type { Announcement, Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { activeLearner, learnersOf, notifyMany } from './notify.js';

type Audience = Pick<Announcement, 'audience' | 'audienceId'>;

/** Who sees an announcement. Suspended learners do not. */
function receives({ audience, audienceId }: Audience): Prisma.UserWhereInput {
  if (audience === 'all') return activeLearner;
  // A missing id must never match everyone.
  if (!audienceId) return { id: { in: [] } };
  if (audience === 'course') return learnersOf(audienceId);
  const items = { some: { itemType: 'bundle', itemId: audienceId } };
  return { ...activeLearner, orders: { some: { status: 'paid', items } } };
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
  await notifyMany(tx, receives(announcement), {
    kind: 'announcement',
    announcementId: announcement.id,
    title: announcement.title,
    body: announcement.body,
    byEmail: announcement.sendEmail,
  });
  return tx.announcement.update({
    where: { id: announcement.id },
    data: { sentAt: new Date() },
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
