import { NextRequest, NextResponse } from 'next/server';
import { getRequestSession } from '@/lib/server/auth';
import {
  saveUploadedFile,
  listUploadedFiles,
  deleteUploadedFile,
  isR2Configured,
  getTotalStorageUsage,
  MAX_TOTAL_STORAGE_BYTES,
  MAX_TOTAL_STORAGE_MB,
  MAX_SINGLE_FILE_BYTES,
} from '@/lib/server/storage';
import {
  notifySuperAdminsOfAdminChange,
  syncFromMongoDBIfNeeded,
  waitForStorePersistence,
} from '@/lib/server/store';

// Verify admin session & content/media permissions for upload operations
async function checkAuth(request: NextRequest) {
  const sessionUser = await getRequestSession(request);
  if (!sessionUser) {
    return { ok: false, status: 401, error: 'Unauthorized. Please login.' };
  }
  const perms = sessionUser.permissions;
  const hasMediaAccess =
    sessionUser.role === 'superadmin' ||
    Boolean(perms?.courses || perms?.trainers || perms?.blog || perms?.testimonials || perms?.settings);
  if (!hasMediaAccess) {
    return { ok: false, status: 403, error: 'Forbidden: You do not have permission to manage media files.' };
  }
  return { ok: true, user: sessionUser };
}

// GET /api/admin/upload - List all uploaded images
export async function GET(request: NextRequest) {
  const auth = await checkAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const images = await listUploadedFiles();
    const usage = await getTotalStorageUsage(images);

    return NextResponse.json({
      success: true,
      images,
      r2Active: isR2Configured(),
      storageUsedBytes: usage.totalBytes,
      storageLimitBytes: usage.maxBytes,
      storageRemainingBytes: usage.remainingBytes,
    });
  } catch (err) {
    console.error('[Media List Error]:', err);
    return NextResponse.json({ success: false, error: 'Media storage unavailable.' }, { status: 503 });
  }
}

// POST /api/admin/upload - Handle file upload
export async function POST(request: NextRequest) {
  const auth = await checkAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json({ success: false, error: 'Expected multipart/form-data request.' }, { status: 400 });
    }
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: 'No image file uploaded.' }, { status: 400 });
    }

    // Validate mime type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/jpg'];
    if (!validTypes.includes(file.type) || !/\.(jpg|jpeg|png|webp|gif|avif)$/i.test(file.name)) {
      return NextResponse.json(
        { success: false, error: 'Only image files (JPG, PNG, WebP, GIF, AVIF) are allowed.' },
        { status: 400 }
      );
    }

    // Limit single file size to 10MB
    if (file.size === 0 || file.size > MAX_SINGLE_FILE_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Image size exceeds maximum limit of 10MB.' },
        { status: 400 }
      );
    }

    // Enforce 100MB total storage quota across all uploaded media
    const usage = await getTotalStorageUsage();
    if (usage.totalBytes + file.size > MAX_TOTAL_STORAGE_BYTES) {
      const usedMB = (usage.totalBytes / (1024 * 1024)).toFixed(2);
      const remainingMB = (usage.remainingBytes / (1024 * 1024)).toFixed(2);
      const fileMB = (file.size / (1024 * 1024)).toFixed(2);
      return NextResponse.json(
        {
          success: false,
          code: 'STORAGE_LIMIT_EXCEEDED',
          error: `Storage limit exceeded: Maximum ${MAX_TOTAL_STORAGE_MB} MB total storage allowed. This image (${fileMB} MB) cannot be uploaded because ${usedMB} MB is already used (${remainingMB} MB remaining). Please delete unused images first.`,
          storageUsedBytes: usage.totalBytes,
          storageLimitBytes: MAX_TOTAL_STORAGE_BYTES,
          storageRemainingBytes: usage.remainingBytes,
        },
        { status: 413 }
      );
    }

    const saved = await saveUploadedFile(file);
    const updatedUsedBytes = usage.totalBytes + saved.size;

    try {
      await syncFromMongoDBIfNeeded();
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Media Image Uploaded',
        message: `${auth.user!.name} (@${auth.user!.username}) uploaded "${saved.filename}"`,
        href: '/admin/media',
        module: 'Media',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification after durable media upload
    }

    return NextResponse.json({
      success: true,
      message: 'Image uploaded successfully.',
      image: saved,
      url: saved.url,
      storageUsedBytes: updatedUsedBytes,
      storageLimitBytes: MAX_TOTAL_STORAGE_BYTES,
      storageRemainingBytes: Math.max(0, MAX_TOTAL_STORAGE_BYTES - updatedUsedBytes),
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'Unsupported image content.') {
      return NextResponse.json({ success: false, error: 'Invalid or corrupt image file.' }, { status: 400 });
    }
    if (err instanceof Error && err.message === 'Media storage unavailable.') {
      return NextResponse.json({ success: false, error: 'Media storage unavailable.' }, { status: 503 });
    }
    console.error('[Upload Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to process file upload.' }, { status: 500 });
  }
}

// DELETE /api/admin/upload?filename=...
export async function DELETE(request: NextRequest) {
  const auth = await checkAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const filename = searchParams.get('filename');

    if (!filename) {
      return NextResponse.json({ success: false, error: 'Filename is required.' }, { status: 400 });
    }

    const deleted = await deleteUploadedFile(filename);
    if (!deleted) {
      return NextResponse.json({ success: false, error: 'File not found.' }, { status: 404 });
    }

    try {
      await syncFromMongoDBIfNeeded();
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Media Image Deleted',
        message: `${auth.user!.name} (@${auth.user!.username}) deleted image "${filename}"`,
        href: '/admin/media',
        module: 'Media',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification after durable media delete
    }

    return NextResponse.json({ success: true, message: 'Image deleted successfully.' });
  } catch (err) {
    if (err instanceof Error && err.message === 'Media storage unavailable.') {
      return NextResponse.json({ success: false, error: 'Media storage unavailable.' }, { status: 503 });
    }
    console.error('[Upload Delete Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to delete file.' }, { status: 500 });
  }
}
