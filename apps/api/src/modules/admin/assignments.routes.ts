import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { dueAt, isLate } from '../learning/assignment.service.js';
import { completeLesson } from '../learning/enrollment.service.js';
import { notify } from '../notifications/notify.js';
import { audit } from './audit.js';
import { contains, id, learnerMatches, optionalText, pageOf, searchSchema } from './fields.js';
import { learnerSelect } from './people.js';

/** The tasks of assignment lessons, and grading. Mounted under the admin router. */
export const adminAssignmentsRouter = Router();
adminAssignmentsRouter.use(requireCsrf);

/** Handed in and not graded yet. */
export const toGrade = {
  submittedAt: { not: null },
  gradedAt: null,
} satisfies Prisma.SubmissionWhereInput;

const assignmentSchema = z
  .object({
    instructions: z.string().trim().min(10).max(20_000),
    maxScore: z.number().int().min(1).max(1000),
    passingScore: z.number().int().min(1).max(1000),
    dueDays: z.number().int().min(1).max(3650).nullable(),
  })
  .strict()
  .refine((a) => a.passingScore <= a.maxScore, {
    path: ['passingScore'],
    message: 'The score to pass cannot be higher than the highest score',
  });

async function findAssignmentLesson(tx: Prisma.TransactionClient, rawId: unknown) {
  const lesson = await tx.lesson.findFirst({
    where: { id: id.parse(rawId), type: 'assignment', module: { course: { deletedAt: null } } },
    select: {
      id: true,
      title: true,
      assignment: true,
      module: { select: { course: { select: { id: true, title: true } } } },
    },
  });
  if (!lesson) throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment lesson not found');
  return lesson;
}

adminAssignmentsRouter.get('/lessons/:id/assignment', async (req, res, next) => {
  try {
    const { assignment, module, ...lesson } = await findAssignmentLesson(prisma, req.params.id);
    res.status(200).json({
      lesson: { ...lesson, courseId: module.course.id, courseTitle: module.course.title },
      assignment: assignment && {
        instructions: assignment.instructions,
        maxScore: assignment.maxScore,
        passingScore: assignment.passingScore,
        dueDays: assignment.dueDays,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminAssignmentsRouter.put('/lessons/:id/assignment', async (req, res, next) => {
  try {
    const input = assignmentSchema.parse(req.body);
    await prisma.$transaction(async (tx) => {
      const lesson = await findAssignmentLesson(tx, req.params.id);
      const saved = await tx.assignment.upsert({
        where: { lessonId: lesson.id },
        update: input,
        create: { ...input, lessonId: lesson.id },
      });
      await audit(
        tx,
        req,
        lesson.assignment ? 'assignment.updated' : 'assignment.created',
        { type: 'assignment', id: saved.id },
        { title: lesson.title, courseId: lesson.module.course.id },
      );
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

const submissionInclude = {
  user: { select: learnerSelect },
  assignment: {
    include: {
      lesson: {
        select: {
          id: true,
          title: true,
          module: { select: { course: { select: { id: true, slug: true, title: true } } } },
        },
      },
    },
  },
} satisfies Prisma.SubmissionInclude;

type SubmissionRow = Prisma.SubmissionGetPayload<{ include: typeof submissionInclude }>;

async function toRows(submissions: SubmissionRow[]) {
  const enrollments = await prisma.enrollment.findMany({
    where: {
      OR: submissions.map((s) => ({
        userId: s.userId,
        courseId: s.assignment.lesson.module.course.id,
      })),
    },
    select: { userId: true, courseId: true, enrolledAt: true },
  });
  return submissions.map((s) => {
    const { course } = s.assignment.lesson.module;
    const joined = enrollments.find((e) => e.userId === s.userId && e.courseId === course.id);
    return {
      id: s.id,
      learner: s.user,
      title: s.assignment.lesson.title,
      courseTitle: course.title,
      submittedAt: s.submittedAt,
      late: isLate(s.submittedAt, dueAt(s.assignment, joined?.enrolledAt)),
      status: s.gradedAt ? (s.passed ? 'passed' : 'returned') : 'waiting',
      score: s.score,
      maxScore: s.maxScore ?? s.assignment.maxScore,
    };
  });
}

async function findSubmission(tx: Prisma.TransactionClient, rawId: unknown) {
  const submission = await tx.submission.findFirst({
    // Drafts are nobody's business but the learner's.
    where: { id: id.parse(rawId), submittedAt: { not: null } },
    include: submissionInclude,
  });
  if (!submission) throw new AppError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found');
  return submission;
}

adminAssignmentsRouter.get('/submissions', async (req, res, next) => {
  try {
    const { q, status, ...paging } = searchSchema
      .extend({ status: z.enum(['waiting', 'passed', 'returned']).optional() })
      .parse(req.query);
    const lesson = q && { title: contains(q) };
    const where: Prisma.SubmissionWhereInput = {
      submittedAt: { not: null },
      ...(status === 'waiting' && { gradedAt: null }),
      ...(status === 'passed' && { passed: true }),
      ...(status === 'returned' && { passed: false }),
      ...(q && { OR: [{ user: learnerMatches(q) }, { assignment: { lesson: lesson || {} } }] }),
    };
    const [total, submissions] = await Promise.all([
      prisma.submission.count({ where }),
      prisma.submission.findMany({
        where,
        // Whoever has waited longest comes first.
        orderBy: [{ submittedAt: status === 'waiting' ? 'asc' : 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
        include: submissionInclude,
      }),
    ]);
    res.status(200).json({ submissions: await toRows(submissions), total, ...paging });
  } catch (err) {
    next(err);
  }
});

adminAssignmentsRouter.get('/submissions/:id', async (req, res, next) => {
  try {
    const submission = await findSubmission(prisma, req.params.id);
    const earlier = await prisma.submission.findMany({
      where: {
        userId: submission.userId,
        assignmentId: submission.assignmentId,
        submittedAt: { lt: submission.submittedAt! },
      },
      orderBy: { submittedAt: 'desc' },
      select: { id: true, submittedAt: true, score: true, feedback: true },
    });
    res.status(200).json({
      submission: {
        ...(await toRows([submission]))[0],
        text: submission.text,
        instructions: submission.assignment.instructions,
        passingScore: submission.assignment.passingScore,
        feedback: submission.feedback,
        gradedAt: submission.gradedAt,
        earlier,
      },
    });
  } catch (err) {
    next(err);
  }
});

/** Grades a submission, or corrects its grade. A completed lesson stays completed. */
adminAssignmentsRouter.put('/submissions/:id/grade', async (req, res, next) => {
  try {
    const input = z
      .object({ score: z.number().int().min(0).max(1000), feedback: optionalText(5000) })
      .strict()
      .parse(req.body);
    const graded = await prisma.$transaction(async (tx) => {
      const submission = await findSubmission(tx, req.params.id);
      const { assignment } = submission;
      const { course } = assignment.lesson.module;
      if (input.score > assignment.maxScore) {
        throw new AppError(400, 'SCORE_TOO_HIGH', `The highest score is ${assignment.maxScore}`);
      }
      const passed = input.score >= assignment.passingScore;
      await tx.submission.update({
        where: { id: submission.id },
        data: { ...input, passed, maxScore: assignment.maxScore, gradedAt: new Date() },
      });
      await notify(tx, submission.userId, {
        title: `Graded: ${assignment.lesson.title}`,
        body: `You got ${input.score} of ${assignment.maxScore}. ${
          passed ? 'You passed.' : 'You have not passed yet. Read the feedback and try again.'
        }`,
        link: `/learn/${course.slug}/lessons/${assignment.lesson.id}`,
        linkLabel: 'Read the feedback',
      });
      await audit(tx, req, 'submission.graded', { type: 'submission', id: submission.id }, {
        userId: submission.userId,
        courseId: course.id,
        title: assignment.lesson.title,
        score: submission.gradedAt ? { from: submission.score, to: input.score } : input.score,
      });
      return { passed, userId: submission.userId, lessonId: assignment.lesson.id, courseId: course.id };
    });
    if (graded.passed) await completeLesson(graded.userId, graded.lessonId, graded.courseId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
