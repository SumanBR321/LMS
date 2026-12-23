import { Router } from 'express';
import type { Announcement, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { emailReady } from '../../lib/email.js';
import { requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { countAudience, publish, PUBLISH_TIMEOUT } from '../notifications/announcement.service.js';
import { audit } from './audit.js';
import { contains, id, pageOf, searchSchema } from './fields.js';
import { loadTitles } from './people.js';

/** Announcements. Mounted under the admin router, which requires an administrator session. */
export const adminAnnouncementsRouter = Router();
adminAnnouncementsRouter.use(requireCsrf);

const YEAR_MS = 366 * 24 * 60 * 60 * 1000;

const audienceFields = {
  audience: z.enum(['all', 'course', 'bundle']),
  audienceId: id.nullable(),
};
type Audience = { audience: 'all' | 'course' | 'bundle'; audienceId: string | null };
const audienceFits = (a: Audience) => (a.audience === 'all') === (a.audienceId === null);
const audienceProblem = { path: ['audienceId'], message: 'Choose a course or bundle' };

const inputSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3)
      .max(120)
      // It becomes an email subject.
      .regex(/^[^\r\n]*$/, 'Use one line'),
    body: z.string().trim().min(3).max(2000),
    ...audienceFields,
    sendEmail: z.boolean(),
    /** Null sends it now. */
    publishAt: z
      .string()
      .datetime({ offset: true })
      .transform((v) => new Date(v))
      .refine((v) => v.getTime() > Date.now(), 'Choose a time in the future')
      .refine((v) => v.getTime() < Date.now() + YEAR_MS, 'Choose a time within a year')
      .nullable(),
  })
  .strict()
  .refine(audienceFits, audienceProblem);

type Input = z.infer<typeof inputSchema>;

async function assertCanSend(tx: Prisma.TransactionClient, input: Input) {
  if (input.sendEmail && !emailReady) {
    throw new AppError(400, 'EMAIL_NOT_SET_UP', 'Email is not set up on the server');
  }
  if (input.audience === 'all') return;
  const where = { id: input.audienceId! };
  const found =
    input.audience === 'course'
      ? await tx.course.count({ where: { ...where, deletedAt: null } })
      : await tx.bundle.count({ where });
  if (found === 0) {
    throw new AppError(400, 'INVALID_REFERENCE', 'The chosen course or bundle does not exist any more');
  }
}

/** Locks one announcement, so that it cannot be sent while it is being changed. */
async function lockAnnouncement(tx: Prisma.TransactionClient, rawId: unknown) {
  const where = { id: id.parse(rawId) };
  await tx.$queryRaw`SELECT "id" FROM "Announcement" WHERE "id" = ${where.id}::uuid FOR UPDATE`;
  const announcement = await tx.announcement.findUnique({ where });
  if (!announcement) throw new AppError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Announcement not found');
  return announcement;
}

async function toRows(announcements: Announcement[]) {
  const audienceIds = announcements.flatMap((a) => a.audienceId ?? []);
  const where = { announcementId: { in: announcements.map((a) => a.id) } };
  const [titles, counts, failed] = await Promise.all([
    loadTitles(audienceIds, audienceIds),
    // Counting a column leaves out the rows where it is empty.
    prisma.notification.groupBy({
      by: ['announcementId'],
      where,
      _count: { _all: true, readAt: true, emailedAt: true, emailDueAt: true },
    }),
    prisma.notification.groupBy({
      by: ['announcementId'],
      where: { ...where, emailAttempts: { gte: 1 }, emailDueAt: null, emailedAt: null },
      _count: { _all: true },
    }),
  ]);
  return announcements.map(({ createdAt: _c, ...a }) => {
    const count = counts.find((c) => c.announcementId === a.id)?._count;
    return {
      ...a,
      audienceTitle: a.audienceId ? (titles.get(a.audienceId) ?? 'Deleted item') : null,
      people: count?._all ?? 0,
      read: count?.readAt ?? 0,
      emailed: count?.emailedAt ?? 0,
      emailsWaiting: count?.emailDueAt ?? 0,
      emailsNotSent: failed.find((f) => f.announcementId === a.id)?._count._all ?? 0,
    };
  });
}

adminAnnouncementsRouter.get('/announcements', async (req, res, next) => {
  try {
    const { q, status, ...paging } = searchSchema
      .extend({ status: z.enum(['scheduled', 'sent']).optional() })
      .parse(req.query);
    const where: Prisma.AnnouncementWhereInput = {
      ...(q && { title: contains(q) }),
      ...(status && { sentAt: status === 'sent' ? { not: null } : null }),
    };
    const [total, announcements] = await Promise.all([
      prisma.announcement.count({ where }),
      prisma.announcement.findMany({
        where,
        orderBy: [{ publishAt: 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
      }),
    ]);
    res.status(200).json({ announcements: await toRows(announcements), total, ...paging });
  } catch (err) {
    next(err);
  }
});

/** How many people an announcement would reach if it were sent now. */
adminAnnouncementsRouter.get('/announcements/audience', async (req, res, next) => {
  try {
    const audience = z
      .object({ ...audienceFields, audienceId: id.nullable().default(null) })
      .refine(audienceFits, audienceProblem)
      .parse(req.query);
    res.status(200).json({ ...(await countAudience(audience)), emailReady });
  } catch (err) {
    next(err);
  }
});

adminAnnouncementsRouter.post('/announcements', async (req, res, next) => {
  try {
    const { publishAt, ...input } = inputSchema.parse(req.body);
    const saved = await prisma.$transaction(async (tx) => {
      await assertCanSend(tx, { publishAt, ...input });
      const created = await tx.announcement.create({
        data: { ...input, publishAt: publishAt ?? new Date() },
      });
      const action = publishAt ? 'announcement.scheduled' : 'announcement.sent';
      await audit(tx, req, action, { type: 'announcement', id: created.id }, { name: input.title });
      return publishAt ? created : publish(tx, created);
    }, PUBLISH_TIMEOUT);
    res.status(201).json({ announcement: (await toRows([saved]))[0] });
  } catch (err) {
    next(err);
  }
});

/** Changes an announcement that is still waiting, or sends it now. */
adminAnnouncementsRouter.put('/announcements/:id', async (req, res, next) => {
  try {
    const { publishAt, ...input } = inputSchema.parse(req.body);
    const saved = await prisma.$transaction(async (tx) => {
      const before = await lockAnnouncement(tx, req.params.id);
      if (before.sentAt) {
        throw new AppError(409, 'ALREADY_SENT', 'This announcement has already been sent');
      }
      await assertCanSend(tx, { publishAt, ...input });
      const data = { ...input, publishAt: publishAt ?? new Date() };
      const updated = await tx.announcement.update({ where: { id: before.id }, data });
      const changed = (Object.keys(data) as (keyof typeof data)[]).filter(
        (key) => data[key]?.valueOf() !== before[key]?.valueOf(),
      );
      const action = publishAt ? 'announcement.updated' : 'announcement.sent';
      if (!publishAt || changed.length > 0) {
        await audit(tx, req, action, { type: 'announcement', id: before.id }, {
          name: input.title,
          ...(publishAt && { changed }),
        });
      }
      return publishAt ? updated : publish(tx, updated);
    }, PUBLISH_TIMEOUT);
    res.status(200).json({ announcement: (await toRows([saved]))[0] });
  } catch (err) {
    next(err);
  }
});

/** Also takes it off every learner's notifications page and stops emails that are still waiting. */
adminAnnouncementsRouter.delete('/announcements/:id', async (req, res, next) => {
  try {
    await prisma.$transaction(async (tx) => {
      const { id: announcementId, title } = await lockAnnouncement(tx, req.params.id);
      await tx.announcement.delete({ where: { id: announcementId } });
      await audit(tx, req, 'announcement.deleted', { type: 'announcement', id: announcementId }, {
        name: title,
      });
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
