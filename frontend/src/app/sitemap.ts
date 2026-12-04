import { SITE_URL } from '@/lib/constants';
import type { MetadataRoute } from 'next';
import { ACADEMY_COURSES } from '@/lib/coursesData';
import { BLOG_POSTS } from '@/lib/blogData';
import { getAllBlogs, getAllCourses, syncFromMongoDBIfNeeded } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await syncFromMongoDBIfNeeded();
  const baseUrl = SITE_URL;

  // 1. Core static pages
  const staticRoutes: MetadataRoute.Sitemap = [
    '',
    '/about',
    '/ielts-courses',
    '/ielts-courses/academic',
    '/ielts-courses/general-training',
    '/online-ielts-classes',
    '/trainers',
    '/student-success',
    '/contact',
    '/register',
    '/blog',
    '/privacy',
    '/terms',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    changeFrequency: route === '' ? 'daily' : 'weekly',
    priority: route === '' ? 1.0 : 0.8,
  }));

  // 2. Dedicated course pages
  const liveCourses = getAllCourses().filter((c) => c.active !== false);
  const courseList = liveCourses.length > 0 ? liveCourses : ACADEMY_COURSES;
  const courseRoutes: MetadataRoute.Sitemap = courseList.map((course) => ({
    url: `${baseUrl}/ielts-courses/${course.slug}`,
    changeFrequency: 'weekly',
    priority: 0.9,
  }));

  // 3. Educational SEO blog guides
  const liveBlogs = getAllBlogs().filter((b) => b.published !== false);
  const blogList = liveBlogs.length > 0 ? liveBlogs : BLOG_POSTS;
  const blogRoutes: MetadataRoute.Sitemap = blogList.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    changeFrequency: 'monthly',
    priority: 0.7,
  }));

  return [...staticRoutes, ...courseRoutes, ...blogRoutes];
}
