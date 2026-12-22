import { SITE_URL } from '@/lib/constants';
import type { MetadataRoute } from 'next';
import { getAllBlogs, getAllCourses, syncFromMongoDBIfNeeded } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await syncFromMongoDBIfNeeded();
  const baseUrl = SITE_URL;

  const liveCourses = getAllCourses().filter((c) => c.active !== false);
  const hasIeltsUkvi = liveCourses.some((c) => c.slug === 'ielts-ukvi');

  // 1. Core static pages
  const staticPaths = [
    '',
    '/about',
    '/ielts-courses',
    ...(hasIeltsUkvi ? ['/ielts-courses/academic', '/ielts-courses/general-training'] : []),
    '/online-ielts-classes',
    '/trainers',
    '/student-success',
    '/contact',
    '/register',
    '/blog',
    '/privacy',
    '/terms',
  ];

  const staticRoutes: MetadataRoute.Sitemap = staticPaths.map((route) => ({
    url: `${baseUrl}${route}`,
    changeFrequency: route === '' ? 'daily' : 'weekly',
    priority: route === '' ? 1.0 : 0.8,
  }));

  // 2. Dedicated course pages
  const courseRoutes: MetadataRoute.Sitemap = liveCourses.map((course) => ({
    url: `${baseUrl}/ielts-courses/${course.slug}`,
    changeFrequency: 'weekly',
    priority: 0.9,
  }));

  // 3. Educational SEO blog guides
  const liveBlogs = getAllBlogs().filter((b) => b.published !== false);
  const blogRoutes: MetadataRoute.Sitemap = liveBlogs.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    changeFrequency: 'monthly',
    priority: 0.7,
  }));

  return [...staticRoutes, ...courseRoutes, ...blogRoutes];
}
