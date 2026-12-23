import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { slugify, uniqueSlug } from '../../lib/slug.js';
import { requireCsrf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { audit } from './audit.js';
import { assertPriceUnchanged } from './price-changes.routes.js';
import {
  contains,
  explainDbError,
  id,
  joined,
  optionalText,
  pageOf,
  paise,
  searchSchema,
  slug,
  statusSchema,
  title,
  titleSchema,
} from './fields.js';

/** Course management. Mounted under the admin router, which requires an administrator session. */
export const adminCoursesRouter = Router();
adminCoursesRouter.use(requireCsrf);

const lines = z.array(z.string().trim().min(1).max(200)).max(20);
const listSchema = searchSchema.extend({ status: statusSchema.shape.status.optional() });

const courseSchema = z
  .object({
    title,
    slug,
    summary: optionalText(500),
    description: optionalText(10_000),
    categoryId: id.nullable(),
    instructorId: id.nullable(),
    level: z.enum(['Beginner', 'Intermediate', 'Advanced']),
    language: z.string().trim().min(2).max(40),
    outcomes: lines,
    requirements: lines,
    pricePaise: paise,
    compareAtPaise: paise.nullable(),
    certificateEnabled: z.boolean(),
    accessDays: z.number().int().min(1).max(3650).nullable(),
  })
  .strict()
  .refine((c) => c.compareAtPaise === null || c.compareAtPaise > c.pricePaise, {
    path: ['compareAtPaise'],
    message: 'The price before discount must be higher than the price',
  });

// Lesson text is stored and shown as plain text, never as HTML.
const lessonFields = z
  .object({
    title,
    type: z.enum(['video', 'document', 'text', 'quiz', 'assignment']),
    durationSec: z.number().int().min(0).max(86_400),
    isFreePreview: z.boolean(),
    isRequired: z.boolean(),
    body: optionalText(20_000),
  })
  .strict();
const onlyTextHasBody = <T extends z.infer<typeof lessonFields>>(l: T) => ({
  ...l,
  body: l.type === 'text' ? l.body : null,
});
const lessonSchema = lessonFields.transform(onlyTextHasBody);
/** `moduleId` moves the lesson to the end of another module of the same course. */
const lessonUpdateSchema = lessonFields.extend({ moduleId: id.optional() }).transform(onlyTextHasBody);

const orderSchema = z.object({ ids: z.array(id).max(500) }).strict();

const modulesSelect = {
  orderBy: { position: 'asc' },
  select: {
    id: true,
    title: true,
    lessons: {
      orderBy: { position: 'asc' },
      select: {
        id: true,
        title: true,
        type: true,
        durationSec: true,
        isFreePreview: true,
        isRequired: true,
        body: true,
      },
    },
  },
} satisfies Prisma.Course$modulesArgs;

const courseSelect = {
  id: true,
  title: true,
  slug: true,
  summary: true,
  description: true,
  categoryId: true,
  instructorId: true,
  level: true,
  language: true,
  outcomes: true,
  requirements: true,
  pricePaise: true,
  compareAtPaise: true,
  certificateEnabled: true,
  accessDays: true,
  status: true,
  updatedAt: true,
  _count: { select: { enrollments: { where: joined } } },
} satisfies Prisma.CourseSelect;

function toAdminCourse(course: Prisma.CourseGetPayload<{ select: typeof courseSelect }>) {
  const { _count, ...fields } = course;
  return {
    ...fields,
    pricePaise: Number(course.pricePaise),
    compareAtPaise: course.compareAtPaise === null ? null : Number(course.compareAtPaise),
    learnerCount: _count.enrollments,
  };
}

async function findCourse(tx: Prisma.TransactionClient, rawId: unknown) {
  const course = await tx.course.findFirst({
    where: { id: id.parse(rawId), deletedAt: null },
    select: courseSelect,
  });
  if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
  return course;
}

async function findModule(tx: Prisma.TransactionClient, rawId: unknown) {
  const module = await tx.module.findFirst({
    where: { id: id.parse(rawId), course: { deletedAt: null } },
  });
  if (!module) throw new AppError(404, 'MODULE_NOT_FOUND', 'Module not found');
  return module;
}

async function findLesson(tx: Prisma.TransactionClient, rawId: unknown) {
  const lesson = await tx.lesson.findFirst({
    where: { id: id.parse(rawId), module: { course: { deletedAt: null } } },
    include: { module: { select: { courseId: true } } },
  });
  if (!lesson) throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found');
  return lesson;
}

const getModules = (tx: Prisma.TransactionClient, courseId: string) =>
  tx.module.findMany({ where: { courseId }, ...modulesSelect });

/** A published course without lessons could be bought and then not opened. */
async function assertHasLessons(tx: Prisma.TransactionClient, courseId: string, message: string) {
  if ((await tx.lesson.count({ where: { module: { courseId } } })) === 0) {
    throw new AppError(409, 'COURSE_HAS_NO_LESSONS', message);
  }
}

async function assertStillSellable(tx: Prisma.TransactionClient, courseId: string) {
  const course = await tx.course.findUniqueOrThrow({
    where: { id: courseId },
    select: { status: true },
  });
  if (course.status === 'published') {
    await assertHasLessons(
      tx,
      courseId,
      'A published course needs at least one lesson. Unpublish it first.',
    );
  }
}

/** The new order must name every item exactly once, or something changed in another window. */
function assertSameItems(existing: { id: string }[], ids: string[]) {
  const wanted = new Set(ids);
  if (wanted.size !== ids.length || existing.length !== ids.length || !existing.every((e) => wanted.has(e.id))) {
    throw new AppError(409, 'ORDER_OUTDATED', 'The curriculum has changed. Reload and try again.');
  }
}

adminCoursesRouter.get('/categories', async (_req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        _count: { select: { courses: { where: { deletedAt: null } } } },
      },
    });
    res.status(200).json({
      categories: categories.map(({ _count, ...c }) => ({ ...c, courseCount: _count.courses })),
    });
  } catch (err) {
    next(err);
  }
});

const categorySchema = z.object({ name: z.string().trim().min(2).max(60) }).strict();

async function findCategory(tx: Prisma.TransactionClient, rawId: unknown) {
  const category = await tx.category.findUnique({ where: { id: id.parse(rawId) } });
  if (!category) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
  return category;
}

/** The web address stays the same, so links to the category keep working. */
adminCoursesRouter.put('/categories/:id', async (req, res, next) => {
  try {
    const { name } = categorySchema.parse(req.body);
    await prisma.$transaction(async (tx) => {
      const category = await findCategory(tx, req.params.id);
      const taken = await tx.category.count({
        where: { id: { not: category.id }, name: { equals: name, mode: 'insensitive' } },
      });
      if (taken > 0) throw new AppError(409, 'CATEGORY_EXISTS', 'This category already exists');
      if (name === category.name) return;
      await tx.category.update({ where: { id: category.id }, data: { name } });
      await audit(tx, req, 'category.renamed', { type: 'category', id: category.id }, {
        name,
        from: category.name,
      });
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.delete('/categories/:id', async (req, res, next) => {
  try {
    await prisma.$transaction(async (tx) => {
      const category = await findCategory(tx, req.params.id);
      const used = await tx.course.count({ where: { categoryId: category.id, deletedAt: null } });
      if (used > 0) {
        throw new AppError(
          409,
          'CATEGORY_IN_USE',
          'Courses still use this category. Give them another one first.',
        );
      }
      await tx.category.delete({ where: { id: category.id } });
      await audit(tx, req, 'category.deleted', { type: 'category', id: category.id }, {
        name: category.name,
      });
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.post('/categories', async (req, res, next) => {
  try {
    const { name } = categorySchema.parse(req.body);
    const category = await prisma.$transaction(async (tx) => {
      const existing = await tx.category.findMany({ select: { name: true, slug: true } });
      if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        throw new AppError(409, 'CATEGORY_EXISTS', 'This category already exists');
      }
      const slug = uniqueSlug(slugify(name) || 'category', existing.map((c) => c.slug));
      const created = await tx.category.create({
        data: { name, slug },
        select: { id: true, name: true, slug: true },
      });
      await audit(tx, req, 'category.created', { type: 'category', id: created.id }, { name });
      return created;
    });
    res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.get('/instructors', async (_req, res, next) => {
  try {
    const instructors = await prisma.user.findMany({
      where: { role: 'instructor', status: 'active' },
      orderBy: { fullName: 'asc' },
      select: { id: true, fullName: true },
    });
    res.status(200).json({ instructors });
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.get('/courses', async (req, res, next) => {
  try {
    const { q, status, ...paging } = listSchema.parse(req.query);
    const where: Prisma.CourseWhereInput = {
      deletedAt: null,
      ...(status && { status }),
      ...(q && { title: contains(q) }),
    };
    const [total, courses] = await Promise.all([
      prisma.course.count({ where }),
      prisma.course.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageOf(paging),
        select: {
          id: true,
          title: true,
          status: true,
          pricePaise: true,
          category: { select: { name: true } },
          _count: { select: { enrollments: { where: joined } } },
        },
      }),
    ]);
    res.status(200).json({
      courses: courses.map(({ _count, category, ...c }) => ({
        ...c,
        pricePaise: Number(c.pricePaise),
        categoryName: category?.name ?? null,
        learnerCount: _count.enrollments,
      })),
      total,
      ...paging,
    });
  } catch (err) {
    next(err);
  }
});

/** Starts a draft from its title. Everything else is filled in with the editor. */
adminCoursesRouter.post('/courses', async (req, res, next) => {
  try {
    const input = titleSchema.parse(req.body);
    const course = await prisma.$transaction(async (tx) => {
      const base = slugify(input.title) || 'course';
      const similar = await tx.course.findMany({
        where: { slug: { startsWith: base } },
        select: { slug: true },
      });
      const created = await tx.course.create({
        data: {
          title: input.title,
          slug: uniqueSlug(base, similar.map((c) => c.slug)),
          pricePaise: 0n,
        },
        select: { id: true },
      });
      await audit(tx, req, 'course.created', { type: 'course', id: created.id }, input);
      return created;
    });
    res.status(201).json({ course });
  } catch (err) {
    next(explainDbError(err));
  }
});

adminCoursesRouter.get('/courses/:id', async (req, res, next) => {
  try {
    const course = await findCourse(prisma, req.params.id);
    res.status(200).json({
      course: { ...toAdminCourse(course), modules: await getModules(prisma, course.id) },
    });
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.put('/courses/:id', async (req, res, next) => {
  try {
    const { expectedPricePaise, ...body } = req.body as Record<string, unknown>;
    const input = courseSchema.parse(body);
    const course = await prisma.$transaction(async (tx) => {
      const courseId = id.parse(req.params.id);
      await tx.$queryRaw`SELECT "id" FROM "Course" WHERE "id" = ${courseId}::uuid FOR UPDATE`;
      const before = toAdminCourse(await findCourse(tx, courseId));
      assertPriceUnchanged(before.pricePaise, expectedPricePaise);
      const updated = await tx.course.update({
        where: { id: before.id },
        // Zod's strict schema is the allow-list of fields; anything else was already refused.
        data: input,
        select: courseSelect,
      });
      const changed = (Object.keys(input) as (keyof typeof input)[]).filter(
        (key) => JSON.stringify(input[key]) !== JSON.stringify(before[key]),
      );
      if (changed.length > 0) {
        await audit(tx, req, 'course.updated', { type: 'course', id: before.id }, {
          changed,
          ...(changed.includes('pricePaise') && {
            pricePaise: { from: before.pricePaise, to: input.pricePaise },
          }),
        });
      }
      return updated;
    });
    res.status(200).json({ course: toAdminCourse(course) });
  } catch (err) {
    next(explainDbError(err));
  }
});

adminCoursesRouter.put('/courses/:id/status', async (req, res, next) => {
  try {
    const { status } = statusSchema.parse(req.body);
    const course = await prisma.$transaction(async (tx) => {
      const before = await findCourse(tx, req.params.id);
      if (status === before.status) return before;
      if (status === 'published') {
        await assertHasLessons(tx, before.id, 'Add at least one lesson before publishing.');
      }
      const updated = await tx.course.update({
        where: { id: before.id },
        data: { status },
        select: courseSelect,
      });
      await audit(tx, req, `course.${status}`, { type: 'course', id: before.id }, {
        from: before.status,
        pricePaise: Number(before.pricePaise),
      });
      return updated;
    });
    res.status(200).json({ course: toAdminCourse(course) });
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.delete('/courses/:id', async (req, res, next) => {
  try {
    await prisma.$transaction(async (tx) => {
      const course = await findCourse(tx, req.params.id);
      // Any enrollment counts, including ended ones: they are part of the purchase records.
      if ((await tx.enrollment.count({ where: { courseId: course.id } })) > 0) {
        throw new AppError(
          409,
          'COURSE_HAS_LEARNERS',
          'Learners have joined this course, so it cannot be deleted. Archive it instead.',
        );
      }
      await tx.course.update({
        where: { id: course.id },
        // The double hyphen can never be typed in, so the address is free for a new course.
        data: { deletedAt: new Date(), status: 'archived', slug: `${course.slug}--${course.id}` },
      });
      await tx.priceChange.deleteMany({ where: { courseId: course.id } });
      await audit(tx, req, 'course.deleted', { type: 'course', id: course.id }, {
        title: course.title,
      });
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// Curriculum. Every change answers with the whole curriculum, so the editor never guesses.

adminCoursesRouter.post('/courses/:id/modules', async (req, res, next) => {
  try {
    const input = titleSchema.parse(req.body);
    const modules = await prisma.$transaction(async (tx) => {
      const course = await findCourse(tx, req.params.id);
      const last = await tx.module.aggregate({
        where: { courseId: course.id },
        _max: { position: true },
      });
      const module = await tx.module.create({
        data: { courseId: course.id, title: input.title, position: (last._max.position ?? 0) + 1 },
      });
      await audit(tx, req, 'module.created', { type: 'module', id: module.id }, {
        courseId: course.id,
        title: input.title,
      });
      return getModules(tx, course.id);
    });
    res.status(201).json({ modules });
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.put('/courses/:id/modules/order', async (req, res, next) => {
  try {
    const { ids } = orderSchema.parse(req.body);
    const modules = await prisma.$transaction(async (tx) => {
      const course = await findCourse(tx, req.params.id);
      assertSameItems(await getModules(tx, course.id), ids);
      for (const [index, moduleId] of ids.entries()) {
        await tx.module.update({ where: { id: moduleId }, data: { position: index + 1 } });
      }
      await audit(tx, req, 'course.reordered', { type: 'course', id: course.id });
      return getModules(tx, course.id);
    });
    res.status(200).json({ modules });
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.put('/modules/:id', async (req, res, next) => {
  try {
    const input = titleSchema.parse(req.body);
    const modules = await prisma.$transaction(async (tx) => {
      const module = await findModule(tx, req.params.id);
      await tx.module.update({ where: { id: module.id }, data: { title: input.title } });
      await audit(tx, req, 'module.updated', { type: 'module', id: module.id }, {
        courseId: module.courseId,
        title: input.title,
      });
      return getModules(tx, module.courseId);
    });
    res.status(200).json({ modules });
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.delete('/modules/:id', async (req, res, next) => {
  try {
    const modules = await prisma.$transaction(async (tx) => {
      const module = await findModule(tx, req.params.id);
      await tx.module.delete({ where: { id: module.id } });
      await assertStillSellable(tx, module.courseId);
      await audit(tx, req, 'module.deleted', { type: 'module', id: module.id }, {
        courseId: module.courseId,
        title: module.title,
      });
      return getModules(tx, module.courseId);
    });
    res.status(200).json({ modules });
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.post('/modules/:id/lessons', async (req, res, next) => {
  try {
    const input = lessonSchema.parse(req.body);
    const modules = await prisma.$transaction(async (tx) => {
      const module = await findModule(tx, req.params.id);
      const last = await tx.lesson.aggregate({
        where: { moduleId: module.id },
        _max: { position: true },
      });
      const lesson = await tx.lesson.create({
        data: { ...input, moduleId: module.id, position: (last._max.position ?? 0) + 1 },
      });
      await audit(tx, req, 'lesson.created', { type: 'lesson', id: lesson.id }, {
        courseId: module.courseId,
        title: input.title,
      });
      return getModules(tx, module.courseId);
    });
    res.status(201).json({ modules });
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.put('/modules/:id/lessons/order', async (req, res, next) => {
  try {
    const { ids } = orderSchema.parse(req.body);
    const modules = await prisma.$transaction(async (tx) => {
      const module = await findModule(tx, req.params.id);
      const lessons = await tx.lesson.findMany({
        where: { moduleId: module.id },
        select: { id: true },
      });
      assertSameItems(lessons, ids);
      for (const [index, lessonId] of ids.entries()) {
        await tx.lesson.update({ where: { id: lessonId }, data: { position: index + 1 } });
      }
      await audit(tx, req, 'module.reordered', { type: 'module', id: module.id }, {
        courseId: module.courseId,
      });
      return getModules(tx, module.courseId);
    });
    res.status(200).json({ modules });
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.put('/lessons/:id', async (req, res, next) => {
  try {
    const { moduleId, ...input } = lessonUpdateSchema.parse(req.body);
    const modules = await prisma.$transaction(async (tx) => {
      const lesson = await findLesson(tx, req.params.id);
      const moving = moduleId !== undefined && moduleId !== lesson.moduleId;
      if (moving) {
        const target = await findModule(tx, moduleId);
        if (target.courseId !== lesson.module.courseId) {
          throw new AppError(400, 'INVALID_REFERENCE', 'Choose a module of the same course');
        }
      }
      const last = moving
        ? await tx.lesson.aggregate({ where: { moduleId }, _max: { position: true } })
        : null;
      await tx.lesson.update({
        where: { id: lesson.id },
        data: { ...input, ...(last && { moduleId, position: (last._max.position ?? 0) + 1 }) },
      });
      await audit(tx, req, 'lesson.updated', { type: 'lesson', id: lesson.id }, {
        courseId: lesson.module.courseId,
        title: input.title,
      });
      return getModules(tx, lesson.module.courseId);
    });
    res.status(200).json({ modules });
  } catch (err) {
    next(err);
  }
});

adminCoursesRouter.delete('/lessons/:id', async (req, res, next) => {
  try {
    const modules = await prisma.$transaction(async (tx) => {
      const lesson = await findLesson(tx, req.params.id);
      await tx.lesson.delete({ where: { id: lesson.id } });
      await assertStillSellable(tx, lesson.module.courseId);
      await audit(tx, req, 'lesson.deleted', { type: 'lesson', id: lesson.id }, {
        courseId: lesson.module.courseId,
        title: lesson.title,
      });
      return getModules(tx, lesson.module.courseId);
    });
    res.status(200).json({ modules });
  } catch (err) {
    next(err);
  }
});
