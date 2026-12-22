import { getAllCourses, syncFromMongoDBIfNeeded } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await syncFromMongoDBIfNeeded();
    return Response.json({ courses: getAllCourses().filter(course => course.active !== false) });
  } catch {
    return Response.json({ error: 'Course catalog unavailable.' }, { status: 503 });
  }
}
