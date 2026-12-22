import { NextRequest, NextResponse } from 'next/server';
import { getRequestSession } from '@/lib/server/auth';
import {
  getAllEnquiries,
  updateEnquiryStatus,
  deleteEnquiry,
  notifySuperAdminsOfAdminChange,
  syncFromMongoDBIfNeeded,
  waitForStorePersistence,
} from '@/lib/server/store';

const ALLOWED_STATUSES = new Set(['new', 'contacted', 'enrolled', 'lost']);

// Helper to check enquiry access
async function checkEnquiryAccess(request: NextRequest) {
  const sessionUser = await getRequestSession(request);
  if (!sessionUser) {
    return { ok: false, status: 401, error: 'Unauthorized. Please login.' };
  }
  if (sessionUser.role !== 'superadmin' && !sessionUser.permissions?.enquiries) {
    return { ok: false, status: 403, error: 'Forbidden: You do not have permission to view or manage enquiries.' };
  }
  return { ok: true, user: sessionUser };
}

// GET /api/admin/enquiries
export async function GET(request: NextRequest) {
  const auth = await checkEnquiryAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  await syncFromMongoDBIfNeeded(true);
  const enquiries = getAllEnquiries();
  return NextResponse.json({
    success: true,
    enquiries,
    total: enquiries.length,
    newCount: enquiries.filter((e) => e.status === 'new').length,
  });
}

// PATCH /api/admin/enquiries - Update follow-up status or add internal notes (Student registration data is strictly immutable)
export async function PATCH(request: NextRequest) {
  const auth = await checkEnquiryAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A valid JSON object is required.' }, { status: 400 });
    }
    const { id, status, note } = body as Record<string, unknown>;

    if (typeof id !== 'string' || !id.trim() || typeof status !== 'string' || !ALLOWED_STATUSES.has(status)) {
      return NextResponse.json(
        { success: false, error: 'Valid record ID and status (new, contacted, enrolled, lost) are required.' },
        { status: 400 }
      );
    }

    if (note !== undefined && (typeof note !== 'string' || note.trim().length > 2000)) {
      return NextResponse.json({ success: false, error: 'Note must be a string up to 2000 characters.' }, { status: 400 });
    }

    await syncFromMongoDBIfNeeded(true);
    const notePayload = typeof note === 'string' && note.trim()
      ? { text: note.trim(), author: auth.user!.name || auth.user!.username }
      : undefined;
    const result = updateEnquiryStatus(id.trim(), status as 'new' | 'contacted' | 'enrolled' | 'lost', notePayload);

    if (!result.success) {
      return NextResponse.json({ success: false, error: 'Record not found.' }, { status: 404 });
    }

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Lead Status Updated',
        message: `${auth.user!.name} (@${auth.user!.username}) updated "${result.enquiry?.fullName || id}" status to ${status}${notePayload ? ' with note' : ''}`,
        href: '/admin/enquiries',
        module: 'Inquiries',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    return NextResponse.json({
      success: true,
      message: 'Status updated successfully.',
      enquiry: result.enquiry,
    });
  } catch (error) {
    console.error('[Admin Enquiry Update Error]:', error);
    return NextResponse.json({ success: false, error: 'Failed to update status.' }, { status: 500 });
  }
}

// DELETE /api/admin/enquiries
export async function DELETE(request: NextRequest) {
  const auth = await checkEnquiryAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  // Only superadmin can permanently delete leads
  if (auth.user?.role !== 'superadmin') {
    return NextResponse.json(
      { success: false, error: 'Only Super Admin can permanently delete enquiries.' },
      { status: 403 }
    );
  }

  try {
    await syncFromMongoDBIfNeeded(true);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Inquiry ID is required.' }, { status: 400 });
    }

    const existing = getAllEnquiries().find((e) => e.id === id);
    const ok = deleteEnquiry(id);
    if (!ok) {
      return NextResponse.json({ success: false, error: 'Inquiry not found.' }, { status: 404 });
    }

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Inquiry Deleted',
        message: `${auth.user!.name} (@${auth.user!.username}) deleted inquiry "${existing?.fullName || id}"`,
        href: '/admin/enquiries',
        module: 'Inquiries',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    return NextResponse.json({ success: true, message: 'Inquiry deleted successfully.' });
  } catch (error) {
    console.error('[Admin Enquiry Delete Error]:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete inquiry.' }, { status: 500 });
  }
}
