import { Router } from 'express';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../middleware/error.js';

export const catalogRouter = Router();

catalogRouter.get('/categories', async (_req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true, slug: true },
    });
    res.status(200).json({ categories });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/courses', async (req, res, next) => {
  try {
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const categorySlug =
      typeof req.query.category === 'string' ? req.query.category.trim() : undefined;

    const courses = await prisma.course.findMany({
      where: {
        status: 'published',
        deletedAt: null,
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' } },
                { summary: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(categorySlug ? { category: { slug: categorySlug } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        level: true,
        language: true,
        pricePaise: true,
        compareAtPaise: true,
        currency: true,
        category: { select: { name: true, slug: true } },
      },
    });

    res.status(200).json({
      courses: courses.map((c) => ({
        ...c,
        pricePaise: Number(c.pricePaise),
        compareAtPaise: c.compareAtPaise ? Number(c.compareAtPaise) : null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/courses/:slug', async (req, res, next) => {
  try {
    const course = await prisma.course.findFirst({
      where: { slug: req.params.slug, status: 'published', deletedAt: null },
      include: {
        category: { select: { name: true, slug: true } },
        modules: {
          orderBy: { position: 'asc' },
          include: {
            lessons: {
              orderBy: { position: 'asc' },
              select: {
                id: true,
                title: true,
                type: true,
                position: true,
                isFreePreview: true,
                durationSec: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
    }

    res.status(200).json({
      course: {
        ...course,
        pricePaise: Number(course.pricePaise),
        compareAtPaise: course.compareAtPaise ? Number(course.compareAtPaise) : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/bundles', async (_req, res, next) => {
  try {
    const bundles = await prisma.bundle.findMany({
      where: { status: 'published' },
      include: {
        courses: {
          include: {
            course: { select: { id: true, slug: true, title: true, pricePaise: true } },
          },
        },
      },
    });

    res.status(200).json({
      bundles: bundles.map((b) => ({
        ...b,
        pricePaise: Number(b.pricePaise),
        courses: b.courses.map((bc) => ({
          ...bc.course,
          pricePaise: Number(bc.course.pricePaise),
        })),
      })),
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/bundles/:slug', async (req, res, next) => {
  try {
    const bundle = await prisma.bundle.findFirst({
      where: { slug: req.params.slug, status: 'published' },
      include: {
        courses: {
          include: {
            course: { select: { id: true, slug: true, title: true, pricePaise: true } },
          },
        },
      },
    });

    if (!bundle) {
      throw new AppError(404, 'BUNDLE_NOT_FOUND', 'Bundle not found');
    }

    res.status(200).json({
      bundle: {
        ...bundle,
        pricePaise: Number(bundle.pricePaise),
        courses: bundle.courses.map((bc) => ({
          ...bc.course,
          pricePaise: Number(bc.course.pricePaise),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});
