import type { MetadataRoute } from 'next';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://learn.jaskronlearning.com';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/courses', '/bundles', '/about', '/contact', '/verify-certificate'],
        disallow: ['/admin', '/dashboard', '/my-courses', '/learn', '/checkout', '/orders'],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
