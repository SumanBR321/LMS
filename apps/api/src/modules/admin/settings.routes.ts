import { Router } from 'express';
import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { emailReady } from '../../lib/email.js';
import { requireCsrf } from '../../middleware/auth.js';
import {
  contactSchema,
  getContact,
  saveContact,
  type Contact,
} from '../settings/settings.service.js';
import { audit } from './audit.js';

/** Platform settings. Mounted under the admin router, which requires an administrator session. */
export const adminSettingsRouter = Router();
adminSettingsRouter.use(requireCsrf);

/** Placeholders from `.env.example` do not count as keys. */
function razorpayMode(): 'live' | 'test' | 'off' {
  const { RAZORPAY_KEY_ID: keyId, RAZORPAY_KEY_SECRET: key, RAZORPAY_WEBHOOK_SECRET: hook } = env;
  const mode = /^rzp_(live|test)_(?!placeholder)/.exec(keyId)?.[1];
  const ready = [key, hook].every((v) => v && !v.startsWith('replace_with_'));
  return mode && ready ? (mode as 'live' | 'test') : 'off';
}

adminSettingsRouter.get('/settings', async (_req, res, next) => {
  try {
    res.status(200).json({
      contact: await getContact(),
      // What is set up, never the keys or passwords themselves.
      connections: {
        razorpay: razorpayMode(),
        webhookUrl: new URL('/api/v1/webhooks/razorpay', env.API_URL).toString(),
        email: emailReady,
        emailFrom: env.EMAIL_FROM,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminSettingsRouter.put('/settings', async (req, res, next) => {
  try {
    const contact = contactSchema.parse(req.body);
    await prisma.$transaction(async (tx) => {
      const before = await getContact();
      const changed = (Object.keys(contact) as (keyof Contact)[]).filter(
        (key) => contact[key] !== before[key],
      );
      if (changed.length === 0) return;
      await saveContact(tx, contact);
      await audit(tx, req, 'settings.updated', { type: 'settings', id: 'contact' }, { changed });
    });
    res.status(200).json({ contact });
  } catch (err) {
    next(err);
  }
});
