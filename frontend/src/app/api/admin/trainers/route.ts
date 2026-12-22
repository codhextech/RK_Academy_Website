import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getRequestSession } from '@/lib/server/auth';
import { R2_MEDIA } from '@/lib/constants';
import {
  getAllTrainers,
  createTrainer,
  updateTrainer,
  deleteTrainer,
  notifySuperAdminsOfAdminChange,
  syncFromMongoDBIfNeeded,
  waitForStorePersistence,
} from '@/lib/server/store';

// Helper to check trainers access
async function checkTrainerAccess(request: NextRequest) {
  const sessionUser = await getRequestSession(request);
  if (!sessionUser) {
    return { ok: false, status: 401, error: 'Unauthorized. Please login.' };
  }
  if (sessionUser.role !== 'superadmin' && !sessionUser.permissions?.trainers && !sessionUser.permissions?.courses) {
    return { ok: false, status: 403, error: 'Forbidden: You do not have permission to manage faculty & trainers.' };
  }
  return { ok: true, user: sessionUser };
}

// GET /api/admin/trainers
export async function GET(request: NextRequest) {
  const auth = await checkTrainerAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  await syncFromMongoDBIfNeeded(true);
  const trainers = getAllTrainers();
  return NextResponse.json({ success: true, trainers });
}

// POST /api/admin/trainers - Create trainer
export async function POST(request: NextRequest) {
  const auth = await checkTrainerAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A valid JSON object is required.' }, { status: 400 });
    }
    const { name, role, badge, image, organizationOrUniversity, qualifications, specialties, active } = body as Record<string, unknown>;

    if (typeof name !== 'string' || !name.trim() || typeof role !== 'string' || !role.trim()) {
      return NextResponse.json({ success: false, error: 'Name and role are required.' }, { status: 400 });
    }

    await syncFromMongoDBIfNeeded(true);

    const quals = Array.isArray(qualifications)
      ? qualifications.filter((q): q is string => typeof q === 'string' && Boolean(q.trim())).map((q) => q.trim())
      : (typeof qualifications === 'string' ? qualifications.split('\n').map((q) => q.trim()).filter(Boolean) : []);

    const specs = Array.isArray(specialties)
      ? specialties.filter((s): s is string => typeof s === 'string' && Boolean(s.trim())).map((s) => s.trim())
      : (typeof specialties === 'string' ? specialties.split('\n').map((s) => s.trim()).filter(Boolean) : []);

    const trainer = createTrainer({
      name: name.trim(),
      role: role.trim(),
      badge: typeof badge === 'string' && badge.trim() ? badge.trim() : 'Faculty Member',
      image: typeof image === 'string' && image.trim() ? image.trim() : R2_MEDIA.trainers.nepethika,
      organizationOrUniversity: typeof organizationOrUniversity === 'string' && organizationOrUniversity.trim() ? organizationOrUniversity.trim() : 'RK International Language Academy',
      qualifications: quals,
      specialties: specs,
      active: active !== undefined ? Boolean(active) : true,
    });

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Trainer Added',
        message: `${auth.user!.name} (@${auth.user!.username}) added faculty member "${trainer.name}"`,
        href: '/admin/trainers',
        module: 'Trainers',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    revalidatePath('/trainers');

    return NextResponse.json({ success: true, message: 'Trainer added successfully.', trainer });
  } catch (err) {
    console.error('[Admin Trainer Create Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to add trainer.' }, { status: 500 });
  }
}

// PATCH /api/admin/trainers - Update trainer
export async function PATCH(request: NextRequest) {
  const auth = await checkTrainerAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A valid JSON object is required.' }, { status: 400 });
    }
    const { id, qualifications, specialties, ...updates } = body as Record<string, unknown>;

    if (typeof id !== 'string' || !id.trim()) {
      return NextResponse.json({ success: false, error: 'Trainer ID is required.' }, { status: 400 });
    }

    const allowedStringKeys = ['name', 'role', 'badge', 'image', 'organizationOrUniversity'];
    const updatePayload: Record<string, unknown> = {};
    for (const key of allowedStringKeys) {
      if (typeof updates[key] === 'string') {
        updatePayload[key] = (updates[key] as string).trim();
      }
    }
    if (updates.active !== undefined) {
      updatePayload.active = Boolean(updates.active);
    }
    if (qualifications !== undefined) {
      updatePayload.qualifications = Array.isArray(qualifications)
        ? qualifications.filter((q): q is string => typeof q === 'string' && Boolean(q.trim())).map((q) => q.trim())
        : (typeof qualifications === 'string' ? qualifications.split('\n').map((q) => q.trim()).filter(Boolean) : []);
    }
    if (specialties !== undefined) {
      updatePayload.specialties = Array.isArray(specialties)
        ? specialties.filter((s): s is string => typeof s === 'string' && Boolean(s.trim())).map((s) => s.trim())
        : (typeof specialties === 'string' ? specialties.split('\n').map((s) => s.trim()).filter(Boolean) : []);
    }

    await syncFromMongoDBIfNeeded(true);
    const updated = updateTrainer(id.trim(), updatePayload);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Trainer not found.' }, { status: 404 });
    }

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Trainer Updated',
        message: `${auth.user!.name} (@${auth.user!.username}) updated faculty profile "${updated.name}"`,
        href: '/admin/trainers',
        module: 'Trainers',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    revalidatePath('/trainers');

    return NextResponse.json({ success: true, message: 'Trainer updated successfully.', trainer: updated });
  } catch (err) {
    console.error('[Admin Trainer Update Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to update trainer.' }, { status: 500 });
  }
}

// DELETE /api/admin/trainers
export async function DELETE(request: NextRequest) {
  const auth = await checkTrainerAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    await syncFromMongoDBIfNeeded(true);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Trainer ID is required.' }, { status: 400 });
    }

    const existing = getAllTrainers().find((t) => t.id === id);
    const ok = deleteTrainer(id);
    if (!ok) {
      return NextResponse.json({ success: false, error: 'Trainer not found.' }, { status: 404 });
    }

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Trainer Removed',
        message: `${auth.user!.name} (@${auth.user!.username}) removed faculty member "${existing?.name || id}"`,
        href: '/admin/trainers',
        module: 'Trainers',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    revalidatePath('/trainers');

    return NextResponse.json({ success: true, message: 'Trainer deleted successfully.' });
  } catch (err) {
    console.error('[Admin Trainer Delete Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to delete trainer.' }, { status: 500 });
  }
}
