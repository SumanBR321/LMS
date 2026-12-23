import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../middleware/error.js';

const DAY_MS = 24 * 60 * 60 * 1000;

type Access = { status: string; expiresAt: Date | null };

/** Whether an enrollment currently opens the course. Suspended, revoked and expired ones do not. */
export function hasAccess(enrollment: Access | null | undefined): boolean {
  if (!enrollment) return false;
  const usable = enrollment.status === 'active' || enrollment.status === 'completed';
  return usable && (!enrollment.expiresAt || enrollment.expiresAt > new Date());
}

/** When newly given access ends. Never shortens access the learner still has. `null` is for ever. */
export function accessUntil(accessDays: number | null, existing?: Access | null): Date | null {
  if (!accessDays) return null;
  const current = hasAccess(existing) ? existing! : null;
  if (current && !current.expiresAt) return null;
  return new Date((current?.expiresAt?.getTime() ?? Date.now()) + accessDays * DAY_MS);
}

export async function assertActiveEnrollment(userId: string, courseId: string) {
  const enrollment = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
  if (!hasAccess(enrollment)) {
    throw new AppError(403, 'ENROLLMENT_REQUIRED', 'Active course enrollment is required');
  }
}

/**
 * Joins a free course. This is the only way into a course besides a verified payment, so the price
 * is read here from the database and nothing the browser sends can change it.
 */
export async function enrollInFreeCourse(userId: string, courseId: string): Promise<void> {
  const [user, course, existing] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { emailVerifiedAt: true } }),
    prisma.course.findFirst({
      where: { id: courseId, status: 'published', deletedAt: null },
      select: { pricePaise: true, accessDays: true },
    }),
    prisma.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } }),
  ]);
  if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
  if (course.pricePaise !== 0n) {
    throw new AppError(402, 'PAYMENT_REQUIRED', 'This course must be purchased');
  }
  if (!user.emailVerifiedAt) {
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email before joining a course');
  }
  if (hasAccess(existing)) return;
  if (existing && (existing.status === 'suspended' || existing.status === 'revoked')) {
    // An administrator or a refund removed access, so the learner cannot give it back to themselves.
    throw new AppError(403, 'ENROLLMENT_BLOCKED', 'Your access to this course was removed');
  }

  const expiresAt = accessUntil(course.accessDays);
  if (existing) {
    // The status condition stops this from undoing a removal that happens at the same moment.
    await prisma.enrollment.updateMany({
      where: { id: existing.id, status: { notIn: ['suspended', 'revoked'] } },
      data: { status: existing.completedAt ? 'completed' : 'active', expiresAt },
    });
    return;
  }
  // Two clicks at once: the second insert is skipped instead of failing.
  await prisma.enrollment.createMany({
    data: [{ userId, courseId, source: 'free', expiresAt }],
    skipDuplicates: true,
  });
}

/** Everything needed to work out one learner's progress. Lessons come back in course order. */
export const progressModules = (userId: string) =>
  ({
    orderBy: { position: 'asc' },
    select: {
      id: true,
      title: true,
      lessons: {
        orderBy: { position: 'asc' },
        select: {
          id: true,
          title: true,
          durationSec: true,
          isRequired: true,
          lessonProgress: { where: { userId }, select: { status: true } },
        },
      },
    },
  }) satisfies Prisma.Course$modulesArgs;

interface ProgressModule {
  title: string;
  lessons: {
    id: string;
    title: string;
    durationSec: number;
    isRequired: boolean;
    lessonProgress: { status: string }[];
  }[];
}

export const isLessonDone = (lesson: { lessonProgress: { status: string }[] }) =>
  lesson.lessonProgress[0]?.status === 'completed';

/** Only required lessons count towards the percentage (ARCHITECTURE.md 3.7). */
export function summarizeProgress(modules: ProgressModule[]) {
  const lessons = modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title })));
  const required = lessons.filter((l) => l.isRequired);
  const done = required.filter(isLessonDone);
  const resume = required.find((l) => !isLessonDone(l)) ?? lessons[0];
  return {
    totalLessons: required.length,
    completedLessons: done.length,
    // Rounded down, so 100% always means finished.
    progressPct: required.length ? Math.floor((done.length / required.length) * 100) : 0,
    learnedSec: lessons.filter(isLessonDone).reduce((sum, l) => sum + l.durationSec, 0),
    resumeLesson: resume
      ? { id: resume.id, title: resume.title, moduleTitle: resume.moduleTitle }
      : null,
  };
}

export async function getMyCourses(userId: string) {
  const enrollments = await prisma.enrollment.findMany({
    where: { userId },
    orderBy: { enrolledAt: 'desc' },
    select: {
      id: true,
      status: true,
      enrolledAt: true,
      expiresAt: true,
      course: {
        select: {
          id: true,
          slug: true,
          title: true,
          status: true,
          deletedAt: true,
          category: { select: { name: true, slug: true } },
          instructor: { select: { fullName: true } },
          modules: progressModules(userId),
        },
      },
    },
  });

  return enrollments.map(({ course, ...enrollment }) => {
    const progress = summarizeProgress(course.modules);
    return {
      id: enrollment.id,
      enrolledAt: enrollment.enrolledAt,
      expiresAt: enrollment.expiresAt,
      // The percentage also reaches 100 when an administrator removes the last unfinished lesson.
      completed: enrollment.status === 'completed' || progress.progressPct === 100,
      canLearn: hasAccess(enrollment) && course.status === 'published' && !course.deletedAt,
      course: {
        id: course.id,
        slug: course.slug,
        title: course.title,
        category: course.category,
        instructorName: course.instructor?.fullName ?? null,
      },
      ...progress,
    };
  });
}

/** Records a finished lesson, and finishes the course when it was the last required one. */
export async function completeLesson(userId: string, lessonId: string, courseId: string) {
  const key = { userId_lessonId: { userId, lessonId } };
  const existing = await prisma.lessonProgress.findUnique({ where: key });
  if (existing?.status !== 'completed') {
    const done = { status: 'completed', completedAt: new Date() };
    await prisma.lessonProgress.upsert({
      where: key,
      update: done,
      create: { userId, lessonId, ...done },
    });
  }

  // Counted after saving and outside a transaction, so when the last two lessons finish at the
  // same moment, at least one of the requests sees both.
  const modules = await prisma.module.findMany({ where: { courseId }, ...progressModules(userId) });
  const summary = summarizeProgress(modules);
  if (summary.progressPct === 100) {
    await prisma.enrollment.updateMany({
      where: { userId, courseId, status: 'active' },
      data: { status: 'completed', completedAt: new Date() },
    });
  }
  return summary;
}

export async function getUpcomingSessions(userId: string) {
  const now = Date.now();
  const enrollments = await prisma.enrollment.findMany({
    where: { userId, course: { status: 'published', deletedAt: null } },
    select: { courseId: true, status: true, expiresAt: true },
  });
  const sessions = await prisma.liveSession.findMany({
    where: {
      courseId: { in: enrollments.filter(hasAccess).map((e) => e.courseId) },
      cancelledAt: null,
      startsAt: { gt: new Date(now - DAY_MS) },
    },
    orderBy: { startsAt: 'asc' },
    take: 50,
    select: {
      id: true,
      title: true,
      startsAt: true,
      durationMin: true,
      joinUrl: true,
      course: { select: { title: true, instructor: { select: { fullName: true } } } },
    },
  });
  return sessions
    .filter((s) => s.startsAt.getTime() + s.durationMin * 60_000 > now)
    .map(({ course, ...session }) => ({
      ...session,
      isLive: session.startsAt.getTime() <= now,
      courseTitle: course.title,
      instructorName: course.instructor?.fullName ?? null,
    }));
}

/** Finds a lesson the user may open. Lessons of unpublished courses do not exist for learners. */
export async function loadLesson(
  userId: string,
  rawId: unknown,
  options = { allowPreview: false },
) {
  const lesson = await prisma.lesson.findFirst({
    where: {
      id: z.string().uuid().parse(rawId),
      module: { course: { status: 'published', deletedAt: null } },
    },
    include: { module: { select: { courseId: true } }, videoAsset: true },
  });
  if (!lesson) throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found');
  if (!(options.allowPreview && lesson.isFreePreview)) {
    await assertActiveEnrollment(userId, lesson.module.courseId);
  }
  return lesson;
}
