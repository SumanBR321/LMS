import { logger } from './lib/logger.js';
import { applyPriceChanges } from './modules/admin/price-changes.routes.js';
import { removeOldThrottles } from './modules/auth/login-throttle.js';
import { publishDue } from './modules/notifications/announcement.service.js';
import { sendSessionReminders } from './modules/learning/session-reminders.js';
import { sendDueEmails } from './modules/notifications/notify.js';

/** Work without a visitor waiting for it. Each job is safe to run on several servers at once. */
const JOBS = { applyPriceChanges, publishDue, sendSessionReminders, sendDueEmails, removeOldThrottles };

/** Runs the jobs every 15 seconds. Returns a function that stops them. */
export function startJobs(): () => void {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    for (const [job, work] of Object.entries(JOBS)) {
      // One failing job must not hold up the others.
      await work().catch((err: unknown) => logger.error({ err, job }, 'Background job failed'));
    }
    running = false;
  }, 15_000);
  return () => clearInterval(timer);
}
