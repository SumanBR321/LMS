import type { EnrollmentStatus, Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';

/** Lookups shared by the student, enrollment, payment and audit log pages. */

export const learnerSelect = { id: true, fullName: true, email: true } satisfies Prisma.UserSelect;

/** What an administrator sees of one enrollment. Reads with `toEnrollmentRows`. */
export const enrollmentSelect = {
  id: true,
  userId: true,
  courseId: true,
  source: true,
  status: true,
  enrolledAt: true,
  expiresAt: true,
  user: { select: learnerSelect },
  course: { select: { title: true, status: true } },
} satisfies Prisma.EnrollmentSelect;

type EnrollmentRow = Prisma.EnrollmentGetPayload<{ select: typeof enrollmentSelect }>;

/** The stored status does not change when time runs out, so that is worked out here. */
export const shownStatus = (e: { status: EnrollmentStatus; expiresAt: Date | null }) =>
  (e.status === 'active' || e.status === 'completed') && e.expiresAt && e.expiresAt <= new Date()
    ? 'expired'
    : e.status;

/** The same rule as `shownStatus`, for filtering in the database. */
export function whereShownStatus(status: EnrollmentStatus): Prisma.EnrollmentWhereInput {
  const now = new Date();
  if (status === 'expired') {
    return {
      OR: [
        { status: 'expired' },
        { status: { in: ['active', 'completed'] }, expiresAt: { lte: now } },
      ],
    };
  }
  if (status === 'active' || status === 'completed') {
    return { status, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
  }
  return { status };
}

/** Progress in percent for many learners and courses at once, counted as in `summarizeProgress`. */
export async function loadProgress(pairs: { userId: string; courseId: string }[]) {
  const inCourses = { module: { courseId: { in: [...new Set(pairs.map((p) => p.courseId))] } } };
  const [lessons, done] = await Promise.all([
    prisma.lesson.findMany({
      where: { isRequired: true, ...inCourses },
      select: { module: { select: { courseId: true } } },
    }),
    prisma.lessonProgress.findMany({
      where: {
        userId: { in: [...new Set(pairs.map((p) => p.userId))] },
        status: 'completed',
        lesson: { isRequired: true, ...inCourses },
      },
      select: { userId: true, lesson: { select: { module: { select: { courseId: true } } } } },
    }),
  ]);
  const count = (keys: string[]) =>
    keys.reduce((map, key) => map.set(key, (map.get(key) ?? 0) + 1), new Map<string, number>());
  const required = count(lessons.map((l) => l.module.courseId));
  const completed = count(done.map((d) => `${d.userId} ${d.lesson.module.courseId}`));
  return (userId: string, courseId: string) =>
    Math.floor(
      ((completed.get(`${userId} ${courseId}`) ?? 0) / (required.get(courseId) ?? 1)) * 100,
    );
}

export async function toEnrollmentRows(enrollments: EnrollmentRow[]) {
  const progress = await loadProgress(enrollments);
  return enrollments.map(({ user, userId, courseId, course, status, ...fields }) => ({
    ...fields,
    status: shownStatus({ status, expiresAt: fields.expiresAt }),
    learner: user,
    course: { id: courseId, ...course },
    progressPct: progress(userId, courseId),
  }));
}

/** Names of courses and bundles, including deleted courses, by id. */
export async function loadTitles(courseIds: string[], bundleIds: string[]) {
  const [courses, bundles] = await Promise.all([
    prisma.course.findMany({
      where: { id: { in: courseIds } },
      select: { id: true, title: true },
    }),
    prisma.bundle.findMany({
      where: { id: { in: bundleIds } },
      select: { id: true, title: true },
    }),
  ]);
  return new Map([...courses, ...bundles].map((item) => [item.id, item.title]));
}
