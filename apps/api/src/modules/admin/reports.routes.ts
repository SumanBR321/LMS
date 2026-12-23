import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { loadTitles } from './people.js';

/**
 * Totals for a range of days in India. Read-only, and without personal data. Revenue counts orders
 * that are paid now, on the day their payment arrived, so refunded orders are left out.
 */
export const adminReportsRouter = Router();

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAYS = 731;

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const parsed = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().startsWith(v);
  }, 'Not a real date');
const rangeSchema = z.object({ from: day, to: day });
const checkRange = ({ from, to }: { from: string; to: string }, ctx: z.RefinementCtx) => {
  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;
  if (days < 1 || days > MAX_DAYS) {
    ctx.addIssue({ code: 'custom', path: ['to'], message: 'Choose a range of up to two years' });
  }
};

/** From the start of the first day to the end of the last one, in India. */
const toInstants = ({ from, to }: { from: string; to: string }) => ({
  start: new Date(`${from}T00:00:00+05:30`),
  end: new Date(Date.parse(`${to}T00:00:00+05:30`) + DAY_MS),
});

const paidOrders = (
  { start, end }: { start: Date; end: Date },
  join: Prisma.Sql = Prisma.empty,
) => Prisma.sql`
  FROM "Order" o ${join}
  JOIN LATERAL (
    SELECT min("capturedAt") AS "paidAt" FROM "Payment" WHERE "orderId" = o."id"
  ) p ON true
  WHERE o."status" = 'paid' AND p."paidAt" >= ${start} AND p."paidAt" < ${end}`;

/** The first day of the week (Monday) or month that a day belongs to. */
function startOf(group: 'day' | 'week' | 'month', time: number): string {
  const date = new Date(time);
  if (group === 'month') date.setUTCDate(1);
  if (group === 'week') date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

adminReportsRouter.get('/reports/timeline', async (req, res, next) => {
  try {
    const { group, ...range } = rangeSchema
      .extend({ group: z.enum(['day', 'week', 'month']).default('day') })
      .superRefine(checkRange)
      .parse(req.query);
    const instants = toInstants(range);
    const { start, end } = instants;
    const period = (column: Prisma.Sql) =>
      Prisma.sql`to_char(date_trunc(${group}::text, ${column} AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD') AS "period"`;

    const [sales, enrollments, learners] = await Promise.all([
      prisma.$queryRaw<{ period: string; orders: number; revenue: bigint; discount: bigint }[]>`
        SELECT ${period(Prisma.sql`p."paidAt"`)}, count(*)::int AS "orders",
               sum(o."totalPaise")::bigint AS "revenue", sum(o."discountPaise")::bigint AS "discount"
        ${paidOrders(instants)} GROUP BY 1`,
      prisma.$queryRaw<{ period: string; count: number }[]>`
        SELECT ${period(Prisma.sql`"enrolledAt"`)}, count(*)::int AS "count"
        FROM "Enrollment" WHERE "enrolledAt" >= ${start} AND "enrolledAt" < ${end} GROUP BY 1`,
      prisma.$queryRaw<{ period: string; count: number }[]>`
        SELECT ${period(Prisma.sql`"createdAt"`)}, count(*)::int AS "count"
        FROM "User" WHERE "role" = 'learner' AND "createdAt" >= ${start} AND "createdAt" < ${end}
        GROUP BY 1`,
    ]);

    // Every period is listed, also those in which nothing happened.
    const periods = new Set<string>();
    for (let t = Date.parse(range.from); t <= Date.parse(range.to); t += DAY_MS) {
      periods.add(startOf(group, t));
    }
    const find = <T extends { period: string }>(rows: T[], key: string) =>
      rows.find((r) => r.period === key);
    res.status(200).json({
      rows: [...periods].map((key) => {
        const sold = find(sales, key);
        return {
          period: key,
          orders: sold?.orders ?? 0,
          revenuePaise: Number(sold?.revenue ?? 0n),
          discountPaise: Number(sold?.discount ?? 0n),
          enrollments: find(enrollments, key)?.count ?? 0,
          newLearners: find(learners, key)?.count ?? 0,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

adminReportsRouter.get('/reports/sales', async (req, res, next) => {
  try {
    const instants = toInstants(rangeSchema.superRefine(checkRange).parse(req.query));
    // Checkout puts exactly one item in an order, so the order's total belongs to that item.
    const rows = await prisma.$queryRaw<
      { type: string; id: string; orders: number; revenue: bigint; discount: bigint }[]
    >`
      SELECT i."itemType" AS "type", i."itemId" AS "id", count(*)::int AS "orders",
             sum(o."totalPaise")::bigint AS "revenue", sum(o."discountPaise")::bigint AS "discount"
      ${paidOrders(instants, Prisma.sql`JOIN "OrderItem" i ON i."orderId" = o."id"`)}
      GROUP BY 1, 2 ORDER BY "revenue" DESC, 2`;
    const ids = rows.map((r) => r.id);
    const titles = await loadTitles(ids, ids);
    res.status(200).json({
      rows: rows.map(({ revenue, discount, ...row }) => ({
        ...row,
        title: titles.get(row.id) ?? `Deleted ${row.type}`,
        revenuePaise: Number(revenue),
        discountPaise: Number(discount),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/** Who joined each course in the range, how, and how many of them have finished it by now. */
adminReportsRouter.get('/reports/courses', async (req, res, next) => {
  try {
    const { start, end } = toInstants(rangeSchema.superRefine(checkRange).parse(req.query));
    const rows = await prisma.$queryRaw<
      {
        id: string;
        title: string;
        purchase: number;
        bundle: number;
        free: number;
        granted: number;
        joined: number;
        completed: number;
      }[]
    >`
      SELECT c."id", c."title",
             count(e."id") FILTER (WHERE e."source" = 'purchase')::int AS "purchase",
             count(e."id") FILTER (WHERE e."source" = 'bundle')::int AS "bundle",
             count(e."id") FILTER (WHERE e."source" = 'free')::int AS "free",
             count(e."id") FILTER (WHERE e."source" = 'admin_grant')::int AS "granted",
             count(e."id")::int AS "joined",
             count(e."completedAt")::int AS "completed"
      FROM "Course" c
      LEFT JOIN "Enrollment" e
        ON e."courseId" = c."id" AND e."enrolledAt" >= ${start} AND e."enrolledAt" < ${end}
      WHERE c."deletedAt" IS NULL
      GROUP BY c."id" ORDER BY "joined" DESC, c."title"`;
    res.status(200).json({ rows });
  } catch (err) {
    next(err);
  }
});
