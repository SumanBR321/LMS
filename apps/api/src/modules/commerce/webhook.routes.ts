import crypto from 'node:crypto';
import express, { Router } from 'express';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { AppError } from '../../middleware/error.js';
import { processWebhookEvent, webhookPayloadSchema } from './webhook.service.js';

export const webhookRouter = Router();

webhookRouter.post(
  '/razorpay',
  express.raw({ type: 'application/json', limit: '256kb' }),
  async (req, res, next) => {
    try {
      const signature = req.header('x-razorpay-signature');
      if (!signature || !env.RAZORPAY_WEBHOOK_SECRET || !Buffer.isBuffer(req.body)) {
        throw new AppError(400, 'WEBHOOK_SIGNATURE_MISSING', 'Invalid webhook request');
      }

      const expected = crypto
        .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
        .update(req.body)
        .digest('hex');

      const a = Buffer.from(expected);
      const b = Buffer.from(signature);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        logger.warn({ requestId: res.locals.requestId }, 'Invalid Razorpay webhook signature');
        throw new AppError(401, 'WEBHOOK_SIGNATURE_INVALID', 'Invalid webhook signature');
      }

      const payload = webhookPayloadSchema.parse(JSON.parse(req.body.toString('utf8')));

      // Without the header, hash the signed bytes: a replay of the same body gets the same id.
      const eventId =
        req.header('x-razorpay-event-id') ??
        crypto.createHash('sha256').update(req.body).digest('hex');

      const outcome = await processWebhookEvent(eventId, payload);
      res.status(200).json({ ok: true, outcome });
    } catch (err) {
      next(err);
    }
  },
);
