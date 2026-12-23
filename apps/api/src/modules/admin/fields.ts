import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { AppError } from '../../middleware/error.js';

/** Input rules and small helpers shared by the admin routes. */

export const id = z.string().uuid();
export const title = z.string().trim().min(2).max(200);
export const titleSchema = z.object({ title }).strict();
export const slug = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens');
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => v || null);
export const paise = z.number().int().min(0).max(1_000_000_000);
/** Why an administrator changed someone's access. Kept in the audit log. */
export const reason = z.string().trim().min(3).max(300);

export const statusSchema = z
  .object({ status: z.enum(['draft', 'published', 'archived']) })
  .strict();

export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export const searchSchema = pageSchema.extend({ q: z.string().trim().max(100).optional() });

export const pageOf = ({ page, pageSize }: z.infer<typeof pageSchema>) => ({
  skip: (page - 1) * pageSize,
  take: pageSize,
});

export const contains = (q: string) => ({ contains: q, mode: 'insensitive' as const });

export const learnerMatches = (q: string): Prisma.UserWhereInput => ({
  OR: [{ fullName: contains(q) }, { email: contains(q) }, { phone: contains(q) }],
});

/** Enrollments that count as learners of a course. */
export const joined = {
  status: { in: ['active', 'completed'] },
} satisfies Prisma.EnrollmentWhereInput;

/** Turns "already used" and "does not exist" database errors into answers an administrator can use. */
export function explainDbError(err: unknown): unknown {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return new AppError(409, 'SLUG_TAKEN', 'This web address is already in use');
    }
    if (err.code === 'P2003') {
      return new AppError(400, 'INVALID_REFERENCE', 'Something you chose does not exist any more');
    }
  }
  return err;
}
