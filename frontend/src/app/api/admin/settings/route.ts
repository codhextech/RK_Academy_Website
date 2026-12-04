import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getRequestSession } from '@/lib/server/auth';
import {
  getAcademySettings,
  updateAcademySettings,
  notifySuperAdminsOfAdminChange,
  syncFromMongoDBIfNeeded,
  waitForStorePersistence,
} from '@/lib/server/store';

// Helper to check settings access
async function checkSettingsAccess(request: NextRequest) {
  const sessionUser = await getRequestSession(request);
  if (!sessionUser) {
    return { ok: false, status: 401, error: 'Unauthorized. Please login.' };
  }
  if (sessionUser.role !== 'superadmin' && !sessionUser.permissions?.settings) {
    return { ok: false, status: 403, error: 'Forbidden: You do not have permission to view or modify settings.' };
  }
  return { ok: true, user: sessionUser };
}

// GET /api/admin/settings
export async function GET(request: NextRequest) {
  const auth = await checkSettingsAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  await syncFromMongoDBIfNeeded(true);
  const settings = getAcademySettings();
  return NextResponse.json({ success: true, settings });
}

// PATCH /api/admin/settings
export async function PATCH(request: NextRequest) {
  const auth = await checkSettingsAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    await syncFromMongoDBIfNeeded(true);
    const body = await request.json();
    const updated = updateAcademySettings(body);

    notifySuperAdminsOfAdminChange(auth.user!, {
      title: 'Academy Settings Updated',
      message: `${auth.user!.name} (@${auth.user!.username}) updated Academy Site Settings`,
      href: '/admin/settings',
      module: 'Settings',
    });

    await waitForStorePersistence();
    revalidatePath('/', 'layout');

    return NextResponse.json({
      success: true,
      message: 'Academy settings updated successfully.',
      settings: updated,
    });
  } catch (error) {
    console.error('[Admin Settings Update Error]:', error);
    return NextResponse.json({ success: false, error: 'Failed to update settings.' }, { status: 500 });
  }
}
