import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../middleware/error.js';
import { catalogLimiter } from '../../middleware/rateLimit.js';
import { getContact } from '../settings/settings.service.js';

/** Public catalog. Selects fields explicitly so internal columns and drafts never leak. */
export const catalogRouter = Router();

const NEW_COURSE_DAYS = 30;

const publishedCourse = {
  status: 'published',
  deletedAt: null,
} satisfies Prisma.CourseWhereInput;

/** A published bundle with nothing available in it cannot be shown or sold. */
export const availableBundle = {
  status: 'published',
  courses: { some: { course: publishedCourse } },
} satisfies Prisma.BundleWhereInput;

const courseCardSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  level: true,
  language: true,
  pricePaise: true,
  compareAtPaise: true,
  createdAt: true,
  category: { select: { name: true, slug: true } },
  instructor: { select: { fullName: true } },
  modules: { select: { lessons: { select: { durationSec: true } } } },
} satisfies Prisma.CourseSelect;

type CourseCardRow = Prisma.CourseGetPayload<{ select: typeof courseCardSelect }>;

function toCourseCard(course: CourseCardRow) {
  const { createdAt, modules, instructor, pricePaise, compareAtPaise, ...fields } = course;
  const lessons = modules.flatMap((m) => m.lessons);
  return {
    ...fields,
    instructorName: instructor?.fullName ?? null,
    pricePaise: Number(pricePaise),
    // A "was" price is only meaningful when it is higher than the current one.
    compareAtPaise: compareAtPaise && compareAtPaise > pricePaise ? Number(compareAtPaise) : null,
    durationSec: lessons.reduce((sum, l) => sum + l.durationSec, 0),
    isNew: Date.now() - createdAt.getTime() < NEW_COURSE_DAYS * 24 * 60 * 60 * 1000,
  };
}

const bundleSelect = {
  id: true,
  slug: true,
  title: true,
  description: true,
  pricePaise: true,
  courses: {
    where: { course: publishedCourse },
    orderBy: { course: { title: 'asc' } },
    select: { course: { select: courseCardSelect } },
  },
} satisfies Prisma.BundleSelect;

function toBundle(bundle: Prisma.BundleGetPayload<{ select: typeof bundleSelect }>) {
  return {
    ...bundle,
    pricePaise: Number(bundle.pricePaise),
    courses: bundle.courses.map((bc) => toCourseCard(bc.course)),
  };
}

/** Accepts `?level=a` and `?level=a&level=b`. */
const listOf = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess((v) => (v === undefined || Array.isArray(v) ? v : [v]), z.array(item).max(20).optional());

const courseQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: listOf(z.string().trim().min(1).max(100)),
  level: listOf(z.enum(['Beginner', 'Intermediate', 'Advanced'])),
  price: z.enum(['free', 'paid']).optional(),
  sort: z.enum(['popular', 'newest', 'price-asc', 'price-desc']).default('popular'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
});

const courseOrder: Record<
  z.infer<typeof courseQuerySchema>['sort'],
  Prisma.CourseOrderByWithRelationInput
> = {
  popular: { enrollments: { _count: 'desc' } },
  newest: { createdAt: 'desc' },
  'price-asc': { pricePaise: 'asc' },
  'price-desc': { pricePaise: 'desc' },
};

/** For the public contact page. */
catalogRouter.get('/contact-details', catalogLimiter, async (_req, res, next) => {
  try {
    res.status(200).json({ contact: await getContact() });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/categories', catalogLimiter, async (_req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      where: { courses: { some: publishedCourse } },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        _count: { select: { courses: { where: publishedCourse } } },
      },
    });
    res.status(200).json({
      categories: categories.map(({ _count, ...c }) => ({ ...c, courseCount: _count.courses })),
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/courses', catalogLimiter, async (req, res, next) => {
  try {
    const { q, category, level, price, sort, page, pageSize } = courseQuerySchema.parse(req.query);
    const contains = { contains: q, mode: 'insensitive' as const };
    const where: Prisma.CourseWhereInput = {
      ...publishedCourse,
      ...(q && {
        OR: [
          { title: contains },
          { summary: contains },
          { category: { name: contains } },
          { instructor: { fullName: contains } },
        ],
      }),
      ...(category?.length && { category: { slug: { in: category } } }),
      ...(level?.length && { level: { in: level } }),
      ...(price && { pricePaise: price === 'free' ? 0n : { gt: 0n } }),
    };

    const [total, courses] = await Promise.all([
      prisma.course.count({ where }),
      prisma.course.findMany({
        where,
        // The id breaks ties, so a course cannot repeat or vanish between pages.
        orderBy: [courseOrder[sort], { createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: courseCardSelect,
      }),
    ]);

    res.status(200).json({ courses: courses.map(toCourseCard), total, page, pageSize });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/courses/:slug', catalogLimiter, async (req, res, next) => {
  try {
    const course = await prisma.course.findFirst({
      where: { slug: String(req.params.slug), ...publishedCourse },
      select: {
        ...courseCardSelect,
        description: true,
        outcomes: true,
        requirements: true,
        certificateEnabled: true,
        accessDays: true,
        updatedAt: true,
        _count: { select: { materials: true } },
        modules: {
          orderBy: { position: 'asc' },
          select: {
            id: true,
            title: true,
            lessons: {
              orderBy: { position: 'asc' },
              select: { id: true, title: true, type: true, isFreePreview: true, durationSec: true },
            },
          },
        },
        bundleCourses: {
          where: { bundle: { status: 'published' } },
          orderBy: { bundle: { title: 'asc' } },
          select: {
            bundle: { select: { slug: true, title: true, description: true, pricePaise: true } },
          },
        },
      },
    });

    if (!course) {
      throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
    }

    const { _count, bundleCourses, ...fields } = course;
    res.status(200).json({
      course: {
        ...toCourseCard(fields),
        modules: course.modules,
        materialCount: _count.materials,
        bundles: bundleCourses.map(({ bundle }) => ({
          ...bundle,
          pricePaise: Number(bundle.pricePaise),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/bundles', catalogLimiter, async (_req, res, next) => {
  try {
    const bundles = await prisma.bundle.findMany({
      where: availableBundle,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: 100,
      select: bundleSelect,
    });
    res.status(200).json({ bundles: bundles.map(toBundle) });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/bundles/:slug', catalogLimiter, async (req, res, next) => {
  try {
    const bundle = await prisma.bundle.findFirst({
      where: { slug: String(req.params.slug), ...availableBundle },
      select: bundleSelect,
    });
    if (!bundle) {
      throw new AppError(404, 'BUNDLE_NOT_FOUND', 'Bundle not found');
    }
    res.status(200).json({ bundle: toBundle(bundle) });
  } catch (err) {
    next(err);
  }
});
