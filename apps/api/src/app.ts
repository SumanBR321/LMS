import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { defaultApiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { twoFactorRouter } from './modules/auth/two-factor.routes.js';
import { meRouter } from './modules/auth/me.routes.js';
import { catalogRouter } from './modules/catalog/catalog.routes.js';
import { commerceRouter } from './modules/commerce/commerce.routes.js';
import { webhookRouter } from './modules/commerce/webhook.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { contactRouter } from './modules/contact/contact.routes.js';
import { learningRouter } from './modules/learning/learning.routes.js';
import { assignmentRouter } from './modules/learning/assignment.routes.js';
import { quizRouter } from './modules/learning/quiz.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: [env.APP_URL],
      credentials: true,
    }),
  );
  app.use(pinoHttp({ logger }));
  app.use(cookieParser());
  // Raw-body webhook route MUST be mounted before express.json() (SECURITY-RULES.md Part C-3)
  app.use('/api/v1/webhooks', webhookRouter);
  app.use(express.json({ limit: '100kb' }));
  // Most responses are private to one user, so browsers and proxies must not store them.
  app.use('/api/v1', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  // Before the default limiter, because catalog routes have their own.
  app.use('/api/v1', catalogRouter);
  app.use(defaultApiLimiter);

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      env: env.NODE_ENV,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/auth/two-factor', twoFactorRouter);
  app.use('/api/v1/me', meRouter);
  app.use('/api/v1/me', notificationsRouter);
  app.use('/api/v1', contactRouter);
  app.use('/api/v1', commerceRouter);
  app.use('/api/v1', learningRouter);
  app.use('/api/v1', quizRouter);
  app.use('/api/v1', assignmentRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
