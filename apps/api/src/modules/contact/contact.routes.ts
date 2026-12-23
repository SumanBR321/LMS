import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { sendEmail } from '../../lib/email.js';
import { contactLimiter } from '../../middleware/rateLimit.js';
import { getContact } from '../settings/settings.service.js';

/** The public contact form. */
export const contactRouter = Router();

const TOPICS = {
  courses: 'Courses',
  payments: 'Payments',
  certificates: 'Certificates',
  technical: 'Technical support',
};

const messageSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .regex(/^[^\r\n]*$/),
    email: z.string().trim().toLowerCase().email().max(200),
    phone: z
      .string()
      .trim()
      .max(25)
      .regex(/^[0-9+() -]*$/)
      .transform((v) => v || null),
    topic: z.enum(Object.keys(TOPICS) as [keyof typeof TOPICS, ...(keyof typeof TOPICS)[]]),
    message: z.string().trim().min(5).max(3000),
    /** Hidden on the page, so only bots fill it in. */
    website: z.string().max(500),
  })
  .strict();

contactRouter.post('/contact', contactLimiter, async (req, res, next) => {
  try {
    const { website, ...input } = messageSchema.parse(req.body);
    if (!website) {
      await prisma.contactMessage.create({ data: input });
      void forward(input);
    }
    // Bots get the same answer, so they do not learn to leave the field empty.
    res.status(201).json({ message: 'Message received' });
  } catch (err) {
    next(err);
  }
});

type Message = Omit<z.infer<typeof messageSchema>, 'website'>;

/** Best effort: the message is already saved, and administrators see it under Messages. */
async function forward({ name, email, phone, topic, message }: Message): Promise<void> {
  const { supportEmail } = await getContact().catch(() => ({ supportEmail: null }));
  if (!supportEmail) return;
  await sendEmail(supportEmail, {
    subject: `Contact form: ${TOPICS[topic]}`,
    heading: `Message from ${name}`,
    paragraphs: [
      ...message.split(/\s*\n\s*/).filter(Boolean),
      `From: ${name}, ${email}${phone ? `, ${phone}` : ''}`,
    ],
    action: { label: 'Open messages', url: new URL('/admin/messages', env.APP_URL).toString() },
    footer: 'Reply to this email to answer. Then mark the message as handled.',
    replyTo: { name, address: email },
  });
}
