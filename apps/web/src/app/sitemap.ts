import type { MetadataRoute } from 'next';
import { BUNDLES, COURSES } from '@/lib/mock-catalog';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://learn.jaskronlearning.com';

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = [
    '',
    '/courses',
    '/bundles',
    '/about',
    '/contact',
    '/verify-certificate',
    '/terms',
    '/privacy',
    '/refund-policy',
  ].map((path) => ({
    url: `${BASE_URL}${path}`,
    changeFrequency: 'weekly' as const,
    priority: path === '' ? 1 : 0.8,
  }));

  const courseRoutes = COURSES.map((course) => ({
    url: `${BASE_URL}/courses/${course.slug}`,
    changeFrequency: 'weekly' as const,
    priority: 0.9,
  }));

  const bundleRoutes = BUNDLES.map((bundle) => ({
    url: `${BASE_URL}/bundles/${bundle.slug}`,
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  return [...staticRoutes, ...courseRoutes, ...bundleRoutes];
}
