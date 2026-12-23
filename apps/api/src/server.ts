import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { createApp } from './app.js';
import { startAnnouncementWorker } from './modules/notifications/announcement.service.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'JASKRON LMS API listening');
});

const stopAnnouncements = startAnnouncementWorker();

function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down API server');
  stopAnnouncements();
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
