import type { MetadataRoute } from 'next';
import { getAllCourses, getBundles } from '@/lib/catalog';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://learn.jaskronlearning.com';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [courses, bundles] = await Promise.all([getAllCourses(), getBundles()]);
  const entry = (path: string, priority: number) => ({
    url: `${BASE_URL}${path}`,
    changeFrequency: 'weekly' as const,
    priority,
  });

  return [
    entry('', 1),
    ...[
      '/courses',
      '/bundles',
      '/about',
      '/contact',
      '/verify-certificate',
      '/terms',
      '/privacy',
      '/refund-policy',
    ].map((path) => entry(path, 0.8)),
    ...courses.map((course) => entry(`/courses/${course.slug}`, 0.9)),
    ...bundles.map((bundle) => entry(`/bundles/${bundle.slug}`, 0.8)),
  ];
}
