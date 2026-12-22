import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getRequestSession } from '@/lib/server/auth';
import {
  getExamResults,
  addExamResult,
  updateExamResult,
  deleteExamResult,
  getAcademyEvents,
  addAcademyEvent,
  updateAcademyEvent,
  deleteAcademyEvent,
  getStudentStories,
  addStudentStory,
  updateStudentStory,
  deleteStudentStory,
  notifySuperAdminsOfAdminChange,
  syncFromMongoDBIfNeeded,
  waitForStorePersistence,
} from '@/lib/server/store';
import { isR2Configured } from '@/lib/server/storage';

async function checkAuth(request: NextRequest) {
  const user = await getRequestSession(request);
  if (!user) {
    return { ok: false, status: 401, error: 'Unauthorized. Please login.' };
  }
  if (user.role !== 'superadmin' && !user.permissions?.testimonials) return { ok: false, status: 403, error: 'Forbidden.' };
  return { ok: true, user };
}

// GET /api/admin/success - List all results, events, and stories + R2 status
export async function GET(request: NextRequest) {
  const auth = await checkAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    await syncFromMongoDBIfNeeded(true);
    const examResults = getExamResults();
    const events = getAcademyEvents();
    const stories = getStudentStories();
    const r2Active = isR2Configured();

    return NextResponse.json({
      success: true,
      examResults,
      events,
      stories,
      r2Active,
    });
  } catch (err) {
    console.error('[API Success GET Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to fetch success data.' }, { status: 500 });
  }
}

// POST /api/admin/success - Add new item (exam-result, event, or story)
export async function POST(request: NextRequest) {
  const auth = await checkAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A valid JSON object is required.' }, { status: 400 });
    }
    const { type, data } = body as Record<string, unknown>;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return NextResponse.json({ success: false, error: 'Item data object is required.' }, { status: 400 });
    }
    const payload = data as Record<string, unknown>;

    await syncFromMongoDBIfNeeded(true);

    if (type === 'exam-result') {
      if (typeof payload.studentName !== 'string' || !payload.studentName.trim() || typeof payload.overallScore !== 'string' || !payload.overallScore.trim()) {
        return NextResponse.json({ success: false, error: 'Student name and overall score are required.' }, { status: 400 });
      }
      const item = addExamResult(payload as Parameters<typeof addExamResult>[0]);
      await waitForStorePersistence();
      try {
        notifySuperAdminsOfAdminChange(auth.user!, {
          title: 'Exam Result Added',
          message: `${auth.user!.name} (@${auth.user!.username}) added exam result for "${item.studentName}" (${item.overallScore})`,
          href: '/admin/success',
          module: 'Success & Events',
        });
        await waitForStorePersistence();
      } catch {
        // Best-effort notification
      }
      revalidatePath('/student-success');
      revalidatePath('/');
      return NextResponse.json({ success: true, item, message: 'Exam result added successfully.' });
    }

    if (type === 'event') {
      if (typeof payload.title !== 'string' || !payload.title.trim() || typeof payload.date !== 'string' || !payload.date.trim()) {
        return NextResponse.json({ success: false, error: 'Event title and date are required.' }, { status: 400 });
      }
      const item = addAcademyEvent(payload as Parameters<typeof addAcademyEvent>[0]);
      await waitForStorePersistence();
      try {
        notifySuperAdminsOfAdminChange(auth.user!, {
          title: 'Academy Event Added',
          message: `${auth.user!.name} (@${auth.user!.username}) added event "${item.title}"`,
          href: '/admin/success',
          module: 'Success & Events',
        });
        await waitForStorePersistence();
      } catch {
        // Best-effort notification
      }
      revalidatePath('/student-success');
      revalidatePath('/');
      return NextResponse.json({ success: true, item, message: 'Academy event added successfully.' });
    }

    if (type === 'story') {
      if (typeof payload.name !== 'string' || !payload.name.trim() || typeof payload.comment !== 'string' || !payload.comment.trim()) {
        return NextResponse.json({ success: false, error: 'Student name and comment are required.' }, { status: 400 });
      }
      const item = addStudentStory(payload as Parameters<typeof addStudentStory>[0]);
      await waitForStorePersistence();
      try {
        notifySuperAdminsOfAdminChange(auth.user!, {
          title: 'Student Story Added',
          message: `${auth.user!.name} (@${auth.user!.username}) added student review from "${item.name}"`,
          href: '/admin/success',
          module: 'Success & Events',
        });
        await waitForStorePersistence();
      } catch {
        // Best-effort notification
      }
      revalidatePath('/student-success');
      revalidatePath('/');
      return NextResponse.json({ success: true, item, message: 'Student story added successfully.' });
    }

    return NextResponse.json({ success: false, error: 'Invalid item type specified.' }, { status: 400 });
  } catch (err) {
    console.error('[API Success POST Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to save item.' }, { status: 500 });
  }
}

// PUT /api/admin/success - Update an item
export async function PUT(request: NextRequest) {
  const auth = await checkAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A valid JSON object is required.' }, { status: 400 });
    }
    const { type, id, updates } = body as Record<string, unknown>;

    if (typeof id !== 'string' || !id.trim()) {
      return NextResponse.json({ success: false, error: 'Item ID is required.' }, { status: 400 });
    }
    if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
      return NextResponse.json({ success: false, error: 'Updates object is required.' }, { status: 400 });
    }
    const safeUpdates = { ...(updates as Record<string, unknown>) };
    delete safeUpdates.id;

    await syncFromMongoDBIfNeeded(true);

    if (type === 'exam-result') {
      const updated = updateExamResult(id.trim(), safeUpdates);
      if (!updated) return NextResponse.json({ success: false, error: 'Exam result not found.' }, { status: 404 });
      await waitForStorePersistence();
      try {
        notifySuperAdminsOfAdminChange(auth.user!, {
          title: 'Exam Result Updated',
          message: `${auth.user!.name} (@${auth.user!.username}) updated exam result for "${updated.studentName}"`,
          href: '/admin/success',
          module: 'Success & Events',
        });
        await waitForStorePersistence();
      } catch {
        // Best-effort notification
      }
      revalidatePath('/student-success');
      revalidatePath('/');
      return NextResponse.json({ success: true, item: updated, message: 'Exam result updated successfully.' });
    }

    if (type === 'event') {
      const updated = updateAcademyEvent(id.trim(), safeUpdates);
      if (!updated) return NextResponse.json({ success: false, error: 'Event not found.' }, { status: 404 });
      await waitForStorePersistence();
      try {
        notifySuperAdminsOfAdminChange(auth.user!, {
          title: 'Academy Event Updated',
          message: `${auth.user!.name} (@${auth.user!.username}) updated event "${updated.title}"`,
          href: '/admin/success',
          module: 'Success & Events',
        });
        await waitForStorePersistence();
      } catch {
        // Best-effort notification
      }
      revalidatePath('/student-success');
      revalidatePath('/');
      return NextResponse.json({ success: true, item: updated, message: 'Event updated successfully.' });
    }

    if (type === 'story') {
      const updated = updateStudentStory(id.trim(), safeUpdates);
      if (!updated) return NextResponse.json({ success: false, error: 'Student story not found.' }, { status: 404 });
      await waitForStorePersistence();
      try {
        notifySuperAdminsOfAdminChange(auth.user!, {
          title: 'Student Story Updated',
          message: `${auth.user!.name} (@${auth.user!.username}) updated student review from "${updated.name}"`,
          href: '/admin/success',
          module: 'Success & Events',
        });
        await waitForStorePersistence();
      } catch {
        // Best-effort notification
      }
      revalidatePath('/student-success');
      revalidatePath('/');
      return NextResponse.json({ success: true, item: updated, message: 'Student story updated successfully.' });
    }

    return NextResponse.json({ success: false, error: 'Invalid item type.' }, { status: 400 });
  } catch (err) {
    console.error('[API Success PUT Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to update item.' }, { status: 500 });
  }
}

// DELETE /api/admin/success?type=...&id=...
export async function DELETE(request: NextRequest) {
  const auth = await checkAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    await syncFromMongoDBIfNeeded(true);
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const id = searchParams.get('id');

    if (!type || !id) {
      return NextResponse.json({ success: false, error: 'Type and ID are required.' }, { status: 400 });
    }

    if (type === 'exam-result') {
      const existing = getExamResults().find((r) => r.id === id);
      const deleted = deleteExamResult(id);
      if (!deleted) {
        return NextResponse.json({ success: false, error: 'Exam result not found.' }, { status: 404 });
      }
      await waitForStorePersistence();
      try {
        notifySuperAdminsOfAdminChange(auth.user!, {
          title: 'Exam Result Deleted',
          message: `${auth.user!.name} (@${auth.user!.username}) deleted exam result "${existing?.studentName || id}"`,
          href: '/admin/success',
          module: 'Success & Events',
        });
        await waitForStorePersistence();
      } catch {
        // Best-effort notification
      }
      revalidatePath('/student-success');
      revalidatePath('/');
      return NextResponse.json({ success: true, message: 'Exam result deleted.' });
    }

    if (type === 'event') {
      const existing = getAcademyEvents().find((e) => e.id === id);
      const deleted = deleteAcademyEvent(id);
      if (!deleted) {
        return NextResponse.json({ success: false, error: 'Event not found.' }, { status: 404 });
      }
      await waitForStorePersistence();
      try {
        notifySuperAdminsOfAdminChange(auth.user!, {
          title: 'Academy Event Deleted',
          message: `${auth.user!.name} (@${auth.user!.username}) deleted event "${existing?.title || id}"`,
          href: '/admin/success',
          module: 'Success & Events',
        });
        await waitForStorePersistence();
      } catch {
        // Best-effort notification
      }
      revalidatePath('/student-success');
      revalidatePath('/');
      return NextResponse.json({ success: true, message: 'Event deleted.' });
    }

    if (type === 'story') {
      const existing = getStudentStories().find((s) => s.id === id);
      const deleted = deleteStudentStory(id);
      if (!deleted) {
        return NextResponse.json({ success: false, error: 'Student story not found.' }, { status: 404 });
      }
      await waitForStorePersistence();
      try {
        notifySuperAdminsOfAdminChange(auth.user!, {
          title: 'Student Story Deleted',
          message: `${auth.user!.name} (@${auth.user!.username}) deleted student story "${existing?.name || id}"`,
          href: '/admin/success',
          module: 'Success & Events',
        });
        await waitForStorePersistence();
      } catch {
        // Best-effort notification
      }
      revalidatePath('/student-success');
      revalidatePath('/');
      return NextResponse.json({ success: true, message: 'Story deleted.' });
    }

    return NextResponse.json({ success: false, error: 'Invalid type specified.' }, { status: 400 });
  } catch (err) {
    console.error('[API Success DELETE Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to delete item.' }, { status: 500 });
  }
}
