import type { Assignment, Prisma, Submission } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../middleware/error.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Every learner has their own due date, because everyone joins at another time. */
export const dueAt = (assignment: Pick<Assignment, 'dueDays'>, enrolledAt: Date | undefined) =>
  assignment.dueDays && enrolledAt
    ? new Date(enrolledAt.getTime() + assignment.dueDays * DAY_MS)
    : null;

export const isLate = (submittedAt: Date | null, due: Date | null) =>
  submittedAt !== null && due !== null && submittedAt > due;

/** `submissions` are the handed-in ones, newest first. Once passed, always passed. */
function statusOf(submissions: Pick<Submission, 'passed' | 'gradedAt'>[]) {
  if (submissions.some((s) => s.passed)) return 'passed';
  const [latest] = submissions;
  if (!latest) return 'open';
  return latest.gradedAt ? 'returned' : 'waiting';
}

async function loadEnrolledAt(userId: string, courseId: string) {
  const enrollment = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
    select: { enrolledAt: true },
  });
  return enrollment?.enrolledAt;
}

export async function getAssignment(userId: string, courseId: string, assignment: Assignment) {
  const [enrolledAt, rows] = await Promise.all([
    loadEnrolledAt(userId, courseId),
    prisma.submission.findMany({
      where: { userId, assignmentId: assignment.id },
      orderBy: { submittedAt: { sort: 'desc', nulls: 'last' } },
    }),
  ]);
  const due = dueAt(assignment, enrolledAt);
  const submitted = rows.filter((r) => r.submittedAt !== null);
  return {
    instructions: assignment.instructions,
    maxScore: assignment.maxScore,
    passingScore: assignment.passingScore,
    dueAt: due,
    status: statusOf(submitted),
    draft: rows.find((r) => r.submittedAt === null)?.text ?? null,
    submissions: submitted.map((s) => ({
      id: s.id,
      text: s.text,
      submittedAt: s.submittedAt,
      late: isLate(s.submittedAt, due),
      gradedAt: s.gradedAt,
      score: s.score,
      maxScore: s.maxScore,
      passed: s.passed,
      feedback: s.feedback,
    })),
  };
}

/** The assignments of several courses, for the overview page. */
export async function listAssignments(
  userId: string,
  enrollments: { courseId: string; enrolledAt: Date }[],
) {
  const assignments = await prisma.assignment.findMany({
    where: {
      lesson: {
        type: 'assignment',
        module: { courseId: { in: enrollments.map((e) => e.courseId) } },
      },
    },
    orderBy: [
      { lesson: { module: { course: { title: 'asc' } } } },
      { lesson: { module: { position: 'asc' } } },
      { lesson: { position: 'asc' } },
    ],
    include: {
      submissions: {
        where: { userId, submittedAt: { not: null } },
        orderBy: { submittedAt: 'desc' },
      },
      lesson: {
        select: {
          title: true,
          module: { select: { courseId: true, course: { select: { title: true, slug: true } } } },
        },
      },
    },
  });
  return assignments.map(({ lesson, submissions, ...assignment }) => {
    const enrolledAt = enrollments.find((e) => e.courseId === lesson.module.courseId)?.enrolledAt;
    const graded = submissions.find((s) => s.gradedAt !== null);
    return {
      lessonId: assignment.lessonId,
      title: lesson.title,
      course: lesson.module.course,
      assignment: {
        dueAt: dueAt(assignment, enrolledAt),
        status: statusOf(submissions),
        score: graded?.score ?? null,
        maxScore: graded?.maxScore ?? assignment.maxScore,
      },
    };
  });
}

/** Takes turns with the learner's other requests for the same assignment. */
async function lockOwn(tx: Prisma.TransactionClient, userId: string, assignmentId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`assignment ${userId} ${assignmentId}`}))`;
  const submitted = await tx.submission.findMany({
    where: { userId, assignmentId, submittedAt: { not: null } },
    orderBy: { submittedAt: 'desc' },
  });
  const status = statusOf(submitted);
  if (status === 'waiting' || status === 'passed') {
    throw new AppError(
      409,
      'ALREADY_SUBMITTED',
      status === 'passed'
        ? 'You have already passed this assignment'
        : 'Your work is waiting to be graded',
    );
  }
  return tx.submission.findFirst({ where: { userId, assignmentId, submittedAt: null } });
}

/** Saves a draft, or hands the work in. There is at most one draft. */
export async function writeSubmission(
  userId: string,
  assignmentId: string,
  text: string,
  { handIn }: { handIn: boolean },
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const draft = await lockOwn(tx, userId, assignmentId);
    const data = { text, submittedAt: handIn ? new Date() : null };
    if (draft) await tx.submission.update({ where: { id: draft.id }, data });
    else await tx.submission.create({ data: { ...data, userId, assignmentId } });
  });
}

/** Work the learner still has to do: nothing handed in, or handed in and not passed. */
export const countOpenAssignments = (userId: string, courseIds: string[]) =>
  prisma.assignment.count({
    where: {
      lesson: { type: 'assignment', module: { courseId: { in: courseIds } } },
      submissions: {
        none: { userId, submittedAt: { not: null }, OR: [{ passed: true }, { gradedAt: null }] },
      },
    },
  });

/** An assignment lesson is completed by passing it. Without a task yet, nothing blocks it. */
export async function assertAssignmentPassed(userId: string, lessonId: string): Promise<void> {
  const assignment = await prisma.assignment.findFirst({
    where: { lessonId, lesson: { type: 'assignment' } },
    select: { submissions: { where: { userId, passed: true }, take: 1, select: { id: true } } },
  });
  if (assignment && assignment.submissions.length === 0) {
    throw new AppError(409, 'ASSIGNMENT_NOT_PASSED', 'Pass the assignment to complete this lesson');
  }
}
