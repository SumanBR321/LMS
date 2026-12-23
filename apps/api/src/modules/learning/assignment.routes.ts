import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireAuth, requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { getAssignment, listAssignments, writeSubmission } from './assignment.service.js';
import { hasAccess, loadLesson } from './enrollment.service.js';

/** Assignments for learners. Every query is scoped to `req.auth.sub`. */
export const assignmentRouter = Router();

// Stored and shown as plain text, never as HTML.
const text = (min: number) => z.object({ text: z.string().trim().min(min).max(20_000) }).strict();

async function loadAssignment(userId: string, rawLessonId: unknown) {
  const lesson = await loadLesson(userId, rawLessonId);
  const assignment =
    lesson.type === 'assignment' &&
    (await prisma.assignment.findUnique({ where: { lessonId: lesson.id } }));
  if (!assignment) {
    throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'This assignment is not available yet');
  }
  return { assignment, courseId: lesson.module.courseId };
}

assignmentRouter.get('/me/assignments', requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const enrollments = await prisma.enrollment.findMany({
      where: { userId, course: { status: 'published', deletedAt: null } },
      select: { courseId: true, enrolledAt: true, status: true, expiresAt: true },
    });
    res
      .status(200)
      .json({ assignments: await listAssignments(userId, enrollments.filter(hasAccess)) });
  } catch (err) {
    next(err);
  }
});

assignmentRouter.get('/lessons/:id/assignment', requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.sub;
    const { assignment, courseId } = await loadAssignment(userId, req.params.id);
    res.status(200).json({ assignment: await getAssignment(userId, courseId, assignment) });
  } catch (err) {
    next(err);
  }
});

assignmentRouter.put('/lessons/:id/assignment/draft', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const input = text(0).parse(req.body);
    const { assignment } = await loadAssignment(req.auth!.sub, req.params.id);
    await writeSubmission(req.auth!.sub, assignment.id, input.text, { handIn: false });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

assignmentRouter.post('/lessons/:id/assignment/submissions', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const input = text(10).parse(req.body);
    const userId = req.auth!.sub;
    const { assignment, courseId } = await loadAssignment(userId, req.params.id);
    await writeSubmission(userId, assignment.id, input.text, { handIn: true });
    res.status(201).json({ assignment: await getAssignment(userId, courseId, assignment) });
  } catch (err) {
    next(err);
  }
});
