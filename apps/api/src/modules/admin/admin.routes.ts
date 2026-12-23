import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { adminAnnouncementsRouter } from './announcements.routes.js';
import { adminAssignmentsRouter } from './assignments.routes.js';
import { adminBundlesRouter } from './bundles.routes.js';
import { adminCouponsRouter } from './coupons.routes.js';
import { adminCoursesRouter } from './courses.routes.js';
import { adminEnrollmentsRouter } from './enrollments.routes.js';
import { adminLiveSessionsRouter } from './live-sessions.routes.js';
import { adminMessagesRouter } from './messages.routes.js';
import { adminPriceChangesRouter } from './price-changes.routes.js';
import { adminQuizzesRouter } from './quizzes.routes.js';
import { adminRecordsRouter } from './records.routes.js';
import { adminReportsRouter } from './reports.routes.js';
import { adminSettingsRouter } from './settings.routes.js';
import { adminStudentsRouter } from './students.routes.js';

/** Everything here needs a signed-in administrator. Each router also checks CSRF tokens. */
export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));
adminRouter.use(
  adminCoursesRouter,
  adminQuizzesRouter,
  adminAssignmentsRouter,
  adminBundlesRouter,
  adminPriceChangesRouter,
  adminCouponsRouter,
  adminStudentsRouter,
  adminEnrollmentsRouter,
  adminRecordsRouter,
  adminReportsRouter,
  adminAnnouncementsRouter,
  adminLiveSessionsRouter,
  adminMessagesRouter,
  adminSettingsRouter,
);
