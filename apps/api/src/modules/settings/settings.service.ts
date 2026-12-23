import { z } from 'zod';
import { prisma } from '../../db/prisma.js';

const KEY = 'contact';

const line = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => v || null);

/** How visitors and learners reach the company. Everything here is public. */
export const contactSchema = z
  .object({
    supportEmail: z.string().trim().toLowerCase().email().max(200).nullable(),
    supportPhone: z
      .string()
      .trim()
      .regex(/^\+?[0-9][0-9 ()-]{5,24}$/, 'Use digits and spaces, such as +91 98765 43210')
      .nullable(),
    supportHours: line(100),
    address: line(300),
  })
  .strict();

export type Contact = z.infer<typeof contactSchema>;

const EMPTY: Contact = { supportEmail: null, supportPhone: null, supportHours: null, address: null };

export async function getContact(): Promise<Contact> {
  const row = await prisma.siteSetting.findUnique({ where: { key: KEY } });
  return contactSchema.safeParse(row?.value).data ?? EMPTY;
}

/** Pass the transaction that also writes the audit log. */
export async function saveContact(
  tx: Pick<typeof prisma, 'siteSetting'>,
  value: Contact,
): Promise<void> {
  await tx.siteSetting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
}
