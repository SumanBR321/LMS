import { formatIstDateTime } from '@jaskron/shared';
import type { LiveSession, Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { learnersOf, notifyMany } from '../notifications/notify.js';

const HOUR_MS = 60 * 60 * 1000;

type Session = Pick<LiveSession, 'courseId' | 'title' | 'startsAt'>;

/** Tells everyone in the course about one live session, on the website and by email. */
export async function tellLearners(
  tx: Prisma.TransactionClient,
  { courseId, title, startsAt }: Session,
  heading: 'Live session' | 'Starting soon' | 'New time' | 'Cancelled',
): Promise<void> {
  const course = await tx.course.findUniqueOrThrow({
    where: { id: courseId },
    select: { title: true, status: true, deletedAt: true },
  });
  // Nobody can open the course, so nobody can see the session either.
  if (course.status !== 'published' || course.deletedAt) return;
  const when = `${formatIstDateTime(startsAt)}, Indian time`;
  await notifyMany(tx, learnersOf(courseId), {
    kind: 'session',
    byEmail: true,
    title: `${heading}: ${title}`,
    body: `${course.title}\n${
      heading === 'Cancelled' ? `This session on ${when} will not take place.` : `Starts ${when}.`
    }`,
    link: '/live-sessions',
    linkLabel: heading === 'Cancelled' ? 'See your sessions' : 'Get the meeting link',
  });
}

/**
 * Background job: reminds learners a day before and an hour before. A session planned at shorter
 * notice gets one reminder at once.
 */
export async function sendSessionReminders(): Promise<void> {
  for (;;) {
    const sent = await prisma.$transaction(
      async (tx) => {
        const [due] = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "LiveSession"
          WHERE "cancelledAt" IS NULL AND "startsAt" > now() AND (
            ("dayReminderAt" IS NULL AND "startsAt" <= now() + interval '24 hours')
            OR ("hourReminderAt" IS NULL AND "startsAt" <= now() + interval '1 hour')
          ) ORDER BY "startsAt" LIMIT 1 FOR UPDATE SKIP LOCKED`;
        if (!due) return false;
        const session = await tx.liveSession.findUniqueOrThrow({ where: { id: due.id } });
        const now = new Date();
        const soon = session.startsAt.getTime() <= now.getTime() + HOUR_MS;
        await tellLearners(tx, session, soon ? 'Starting soon' : 'Live session');
        await tx.liveSession.update({
          where: { id: session.id },
          data: { dayReminderAt: session.dayReminderAt ?? now, ...(soon && { hourReminderAt: now }) },
        });
        return true;
      },
      { timeout: 60_000 },
    );
    if (!sent) return;
  }
}
