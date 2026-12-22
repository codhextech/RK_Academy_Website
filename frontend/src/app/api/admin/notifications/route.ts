import { NextRequest, NextResponse } from 'next/server';
import { getRequestSession } from '@/lib/server/auth';
import {
  getNotificationsForUser,
  markNotificationsRead,
  syncFromMongoDBIfNeeded,
  waitForStorePersistence,
} from '@/lib/server/store';

// GET /api/admin/notifications - Fetch role-filtered notifications for current admin
export async function GET(request: NextRequest) {
  const sessionUser = await getRequestSession(request);
  if (!sessionUser) {
    return NextResponse.json({ success: false, error: 'Unauthorized. Please login.' }, { status: 401 });
  }

  try {
    await syncFromMongoDBIfNeeded();
    const notifications = getNotificationsForUser(sessionUser);
    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return NextResponse.json({
      success: true,
      notifications,
      unreadCount,
    });
  } catch (err) {
    console.error('[Admin Notifications GET Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to load notifications.' }, { status: 500 });
  }
}

// PATCH /api/admin/notifications - Mark one or all notifications as read for current admin
export async function PATCH(request: NextRequest) {
  const sessionUser = await getRequestSession(request);
  if (!sessionUser) {
    return NextResponse.json({ success: false, error: 'Unauthorized. Please login.' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A valid JSON object is required.' }, { status: 400 });
    }
    const { id, markAll } = body as { id?: unknown; markAll?: unknown };
    if (!markAll && (typeof id !== 'string' || !id.trim())) {
      return NextResponse.json({ success: false, error: 'Provide notification id or markAll: true.' }, { status: 400 });
    }

    await syncFromMongoDBIfNeeded(true);
    const unreadCount = markNotificationsRead(sessionUser, markAll === true ? undefined : (id as string).trim());
    await waitForStorePersistence();

    return NextResponse.json({
      success: true,
      unreadCount,
    });
  } catch (err) {
    console.error('[Admin Notifications PATCH Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to update notifications.' }, { status: 500 });
  }
}
