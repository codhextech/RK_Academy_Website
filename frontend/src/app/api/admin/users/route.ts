import { NextRequest, NextResponse } from 'next/server';
import { getRequestSession } from '@/lib/server/auth';
import {
  getAllUsers,
  createAdminUser,
  updateAdminUser,
  deleteAdminUser,
  notifySuperAdminsOfAdminChange,
  syncFromMongoDBIfNeeded,
  waitForStorePersistence,
} from '@/lib/server/store';

// Helper to ensure only Super Admin can access this route
async function verifySuperAdmin(request: NextRequest) {
  const sessionUser = await getRequestSession(request);
  if (!sessionUser) {
    return { ok: false, status: 401, error: 'Unauthorized. Please login.' };
  }
  if (sessionUser.role !== 'superadmin') {
    return { ok: false, status: 403, error: 'Forbidden: Super Admin privileges required.' };
  }
  return { ok: true, user: sessionUser };
}

// GET /api/admin/users - List all admin/staff accounts + admin quantity info
export async function GET(request: NextRequest) {
  const auth = await verifySuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  await syncFromMongoDBIfNeeded(true);
  const users = getAllUsers();

  return NextResponse.json({
    success: true,
    users,
    totalAdmins: users.length,
    maxAdminsLimit: 4,
  });
}

// POST /api/admin/users - Create new Admin/Staff (Super Admin only)
export async function POST(request: NextRequest) {
  const auth = await verifySuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A valid JSON object is required.' }, { status: 400 });
    }
    const { username, name, password, role, permissions } = body as Record<string, unknown>;

    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password.trim()) {
      return NextResponse.json(
        { success: false, error: 'Username and password are required.' },
        { status: 400 }
      );
    }

    const cleanUsername = username.trim();
    if (cleanUsername.length > 50 || !/^[a-zA-Z0-9._-]+$/.test(cleanUsername)) {
      return NextResponse.json(
        { success: false, error: 'Username must contain only letters, numbers, dots, underscores, or hyphens (max 50 chars).' },
        { status: 400 }
      );
    }

    if (password.length > 1024) {
      return NextResponse.json({ success: false, error: 'Password is too long.' }, { status: 400 });
    }

    if (name !== undefined && (typeof name !== 'string' || name.trim().length > 120)) {
      return NextResponse.json({ success: false, error: 'Invalid display name.' }, { status: 400 });
    }

    if (role !== undefined && role !== 'superadmin' && role !== 'staff') {
      return NextResponse.json({ success: false, error: 'Role must be superadmin or staff.' }, { status: 400 });
    }

    const permInput = (permissions && typeof permissions === 'object' && !Array.isArray(permissions))
      ? (permissions as Record<string, unknown>)
      : {};
    const safePermissions = {
      enquiries: permInput.enquiries !== undefined ? Boolean(permInput.enquiries) : true,
      courses: Boolean(permInput.courses),
      trainers: Boolean(permInput.trainers),
      blog: Boolean(permInput.blog),
      settings: Boolean(permInput.settings),
      testimonials: Boolean(permInput.testimonials),
    };

    await syncFromMongoDBIfNeeded(true);
    const result = createAdminUser({
      username: cleanUsername,
      name: typeof name === 'string' && name.trim() ? name.trim() : cleanUsername,
      password,
      role: role === 'superadmin' ? 'superadmin' : 'staff',
      permissions: safePermissions,
    });

    if (!result.success) {
      const status = /already exists/i.test(result.error || '') ? 409 : 400;
      return NextResponse.json({ success: false, error: result.error }, { status });
    }

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Admin Account Created',
        message: `${auth.user!.name} (@${auth.user!.username}) created admin account @${result.user?.username}`,
        href: '/admin/admins',
        module: 'Admins',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification after durable user creation
    }

    return NextResponse.json({
      success: true,
      message: 'Admin account created successfully.',
      user: result.user,
    });
  } catch (error) {
    console.error('[Admin Create Error]:', error);
    return NextResponse.json({ success: false, error: 'Failed to create admin.' }, { status: 500 });
  }
}

// PATCH /api/admin/users - Update user permissions, active status, password, or update max limit
export async function PATCH(request: NextRequest) {
  const auth = await verifySuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A valid JSON object is required.' }, { status: 400 });
    }
    const { id, maxAdminsLimit, name, role, permissions, active, password } = body as Record<string, unknown>;

    // Admin limit is strictly fixed at 4 accounts and cannot be changed
    if (typeof maxAdminsLimit === 'number') {
      return NextResponse.json(
        { success: false, error: 'Admin limit is fixed at 4 accounts and cannot be increased.' },
        { status: 403 }
      );
    }

    if (typeof id !== 'string' || !id.trim()) {
      return NextResponse.json({ success: false, error: 'User ID is required.' }, { status: 400 });
    }

    if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 120)) {
      return NextResponse.json({ success: false, error: 'Invalid display name.' }, { status: 400 });
    }
    if (role !== undefined && role !== 'superadmin' && role !== 'staff') {
      return NextResponse.json({ success: false, error: 'Role must be superadmin or staff.' }, { status: 400 });
    }
    if (active !== undefined && typeof active !== 'boolean') {
      return NextResponse.json({ success: false, error: 'Active flag must be a boolean.' }, { status: 400 });
    }
    if (password !== undefined && (typeof password !== 'string' || password.length > 1024)) {
      return NextResponse.json({ success: false, error: 'Invalid password.' }, { status: 400 });
    }

    let safePermissions: Record<string, boolean> | undefined;
    if (permissions !== undefined) {
      if (!permissions || typeof permissions !== 'object' || Array.isArray(permissions)) {
        return NextResponse.json({ success: false, error: 'Invalid permissions object.' }, { status: 400 });
      }
      const p = permissions as Record<string, unknown>;
      safePermissions = {};
      for (const k of ['enquiries', 'courses', 'trainers', 'blog', 'settings', 'testimonials']) {
        if (p[k] !== undefined) safePermissions[k] = Boolean(p[k]);
      }
    }

    await syncFromMongoDBIfNeeded(true);
    const result = updateAdminUser(id.trim(), {
      ...(name !== undefined ? { name: (name as string).trim() } : {}),
      ...(role !== undefined ? { role: role as 'superadmin' | 'staff' } : {}),
      ...(active !== undefined ? { active: active as boolean } : {}),
      ...(password !== undefined ? { password: password as string } : {}),
      ...(safePermissions !== undefined ? { permissions: safePermissions } : {}),
    });
    if (!result.success) {
      const status = result.error === 'User not found.' ? 404 : 400;
      return NextResponse.json({ success: false, error: result.error }, { status });
    }

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: password ? 'Admin Password Updated' : 'Admin Account Updated',
        message: `${auth.user!.name} (@${auth.user!.username}) updated @${result.user?.username}`,
        href: '/admin/admins',
        module: 'Admins',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    return NextResponse.json({
      success: true,
      message: password ? 'Password updated successfully.' : 'User details & permissions updated.',
      user: result.user,
    });
  } catch (error) {
    console.error('[Admin Update Error]:', error);
    return NextResponse.json({ success: false, error: 'Failed to update user.' }, { status: 500 });
  }
}

// DELETE /api/admin/users - Delete a staff account
export async function DELETE(request: NextRequest) {
  const auth = await verifySuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    await syncFromMongoDBIfNeeded(true);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'User ID is required.' }, { status: 400 });
    }

    const target = getAllUsers().find((u) => u.id === id);
    const result = deleteAdminUser(id);
    if (!result.success) {
      const status = result.error === 'User not found.' ? 404 : 400;
      return NextResponse.json({ success: false, error: result.error }, { status });
    }

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Admin Account Deleted',
        message: `${auth.user!.name} (@${auth.user!.username}) deleted admin account @${target?.username || id}`,
        href: '/admin/admins',
        module: 'Admins',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    return NextResponse.json({
      success: true,
      message: 'User deleted successfully.',
    });
  } catch (error) {
    console.error('[Admin Delete Error]:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete user.' }, { status: 500 });
  }
}
