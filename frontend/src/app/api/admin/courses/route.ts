import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getRequestSession } from '@/lib/server/auth';
import {
  getAllCourses,
  createCourse,
  updateCourse,
  deleteCourse,
  notifySuperAdminsOfAdminChange,
  syncFromMongoDBIfNeeded,
  waitForStorePersistence,
} from '@/lib/server/store';

// Helper to check courses access
async function checkCourseAccess(request: NextRequest) {
  const sessionUser = await getRequestSession(request);
  if (!sessionUser) {
    return { ok: false, status: 401, error: 'Unauthorized. Please login.' };
  }
  if (sessionUser.role !== 'superadmin' && !sessionUser.permissions?.courses) {
    return { ok: false, status: 403, error: 'Forbidden: You do not have permission to manage courses.' };
  }
  return { ok: true, user: sessionUser };
}

// GET /api/admin/courses
export async function GET(request: NextRequest) {
  const auth = await checkCourseAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  await syncFromMongoDBIfNeeded(true);
  const courses = getAllCourses();
  return NextResponse.json({ success: true, courses });
}

// POST /api/admin/courses - Create course
export async function POST(request: NextRequest) {
  const auth = await checkCourseAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    await syncFromMongoDBIfNeeded(true);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A valid JSON object is required.' }, { status: 400 });
    }
    const {
      title,
      slug,
      shortTitle,
      category,
      tag,
      duration,
      modes,
      campus,
      admissionsStatus,
      description,
      longDescription,
      curriculumHighlights,
      modules,
      image,
      feeLKR,
      targetAudience,
      active,
    } = body;

    if (typeof title !== 'string' || !title.trim() || typeof description !== 'string' || !description.trim()) {
      return NextResponse.json({ success: false, error: 'Title and description are required.' }, { status: 400 });
    }
    if (title.trim().length > 200 || description.trim().length > 2000) {
      return NextResponse.json({ success: false, error: 'Title or description exceeds maximum length.' }, { status: 400 });
    }
    if (slug !== undefined && typeof slug !== 'string') {
      return NextResponse.json({ success: false, error: 'Invalid slug.' }, { status: 400 });
    }

    const course = createCourse({
      title: title.trim(),
      slug: (typeof slug === 'string' && slug.trim()) ? slug.trim() : title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      shortTitle: typeof shortTitle === 'string' && shortTitle.trim() ? shortTitle.trim() : undefined,
      category: typeof category === 'string' && category.trim() ? category.trim() : 'English & Exams',
      tag: typeof tag === 'string' && tag.trim() ? tag.trim() : undefined,
      duration: typeof duration === 'string' && duration.trim() ? duration.trim() : '8 Weeks',
      modes: typeof modes === 'string' && modes.trim() ? modes.trim() : 'In-Person & Live Online',
      campus: typeof campus === 'string' && campus.trim() ? campus.trim() : 'A-9 Road, Kilinochchi',
      admissionsStatus: typeof admissionsStatus === 'string' && admissionsStatus.trim() ? admissionsStatus.trim() : 'Now Enrolling',
      image: typeof image === 'string' && image.trim() ? image.trim() : undefined,
      feeLKR: feeLKR ? Number(feeLKR) : undefined,
      targetAudience: typeof targetAudience === 'string' && targetAudience.trim() ? targetAudience.trim() : 'Beginners and IELTS candidates',
      description: description.trim(),
      longDescription: typeof longDescription === 'string' && longDescription.trim() ? longDescription.trim() : description.trim(),
      curriculumHighlights: Array.isArray(curriculumHighlights) ? curriculumHighlights : [],
      modules: Array.isArray(modules) ? modules : [],
      active: active !== undefined ? Boolean(active) : true,
    });

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Course Created',
        message: `${auth.user!.name} (@${auth.user!.username}) added course "${course.title}"`,
        href: '/admin/courses',
        module: 'Courses',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    revalidatePath('/');
    revalidatePath('/ielts-courses');
    revalidatePath('/ielts-courses/academic');
    revalidatePath('/ielts-courses/general-training');
    revalidatePath('/ielts-courses/[slug]', 'page');
    revalidatePath('/sitemap.xml');

    return NextResponse.json({ success: true, message: 'Course created successfully.', course });
  } catch (err) {
    if (err instanceof Error && /already exists/i.test(err.message)) {
      return NextResponse.json({ success: false, error: err.message }, { status: 409 });
    }
    console.error('[Admin Course Create Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to create course.' }, { status: 500 });
  }
}

// PATCH /api/admin/courses - Update course
export async function PATCH(request: NextRequest) {
  const auth = await checkCourseAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    await syncFromMongoDBIfNeeded(true);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A valid JSON object is required.' }, { status: 400 });
    }
    const { id, ...rawUpdates } = body as Record<string, unknown>;

    if (typeof id !== 'string' || !id.trim()) {
      return NextResponse.json({ success: false, error: 'Course ID or slug is required.' }, { status: 400 });
    }

    const allowedKeys = new Set([
      'title', 'slug', 'shortTitle', 'category', 'tag', 'duration', 'modes', 'campus',
      'admissionsStatus', 'description', 'longDescription', 'curriculumHighlights',
      'modules', 'image', 'feeLKR', 'targetAudience', 'active',
    ]);
    const updates: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(rawUpdates)) {
      if (!allowedKeys.has(key)) continue;
      if (key === 'active') {
        updates.active = Boolean(val);
      } else if (key === 'feeLKR') {
        updates.feeLKR = val === '' || val === null || val === undefined ? undefined : Number(val);
      } else if (typeof val === 'string') {
        updates[key] = val.trim();
      } else {
        updates[key] = val;
      }
    }

    const updated = updateCourse(id.trim(), updates);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Course not found.' }, { status: 404 });
    }

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Course Updated',
        message: `${auth.user!.name} (@${auth.user!.username}) updated course "${updated.title}"`,
        href: '/admin/courses',
        module: 'Courses',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    revalidatePath('/');
    revalidatePath('/ielts-courses');
    revalidatePath('/ielts-courses/academic');
    revalidatePath('/ielts-courses/general-training');
    revalidatePath('/ielts-courses/[slug]', 'page');
    revalidatePath('/sitemap.xml');

    return NextResponse.json({ success: true, message: 'Course updated successfully.', course: updated });
  } catch (err) {
    if (err instanceof Error && /already exists/i.test(err.message)) {
      return NextResponse.json({ success: false, error: err.message }, { status: 409 });
    }
    console.error('[Admin Course Update Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to update course.' }, { status: 500 });
  }
}

// DELETE /api/admin/courses
export async function DELETE(request: NextRequest) {
  const auth = await checkCourseAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    await syncFromMongoDBIfNeeded(true);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Course ID is required.' }, { status: 400 });
    }

    const existing = getAllCourses().find((c) => c.id === id || c.slug === id);
    const ok = deleteCourse(id);
    if (!ok) {
      return NextResponse.json({ success: false, error: 'Course not found.' }, { status: 404 });
    }

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Course Deleted',
        message: `${auth.user!.name} (@${auth.user!.username}) deleted course "${existing?.title || id}"`,
        href: '/admin/courses',
        module: 'Courses',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    revalidatePath('/');
    revalidatePath('/ielts-courses');
    revalidatePath('/ielts-courses/academic');
    revalidatePath('/ielts-courses/general-training');
    revalidatePath('/ielts-courses/[slug]', 'page');
    revalidatePath('/sitemap.xml');

    return NextResponse.json({ success: true, message: 'Course deleted successfully.' });
  } catch (err) {
    console.error('[Admin Course Delete Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to delete course.' }, { status: 500 });
  }
}
