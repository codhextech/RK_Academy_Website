import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getRequestSession } from '@/lib/server/auth';
import { R2_MEDIA } from '@/lib/constants';
import {
  getAllBlogs,
  createBlog,
  updateBlog,
  deleteBlog,
  notifySuperAdminsOfAdminChange,
  syncFromMongoDBIfNeeded,
  waitForStorePersistence,
} from '@/lib/server/store';

// Helper to check blog access
async function checkBlogAccess(request: NextRequest) {
  const sessionUser = await getRequestSession(request);
  if (!sessionUser) {
    return { ok: false, status: 401, error: 'Unauthorized. Please login.' };
  }
  if (sessionUser.role !== 'superadmin' && !sessionUser.permissions?.blog) {
    return { ok: false, status: 403, error: 'Forbidden: You do not have permission to manage blog articles.' };
  }
  return { ok: true, user: sessionUser };
}

// GET /api/admin/blog
export async function GET(request: NextRequest) {
  const auth = await checkBlogAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  await syncFromMongoDBIfNeeded(true);
  const blogs = getAllBlogs();
  return NextResponse.json({ success: true, blogs });
}

// POST /api/admin/blog - Create article
export async function POST(request: NextRequest) {
  const auth = await checkBlogAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    await syncFromMongoDBIfNeeded(true);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A valid JSON object is required.' }, { status: 400 });
    }
    const { title, slug, category, date, readTime, author, authorRole, image, excerpt, content, published } = body;

    if (typeof title !== 'string' || !title.trim() || typeof excerpt !== 'string' || !excerpt.trim()) {
      return NextResponse.json({ success: false, error: 'Title and excerpt are required.' }, { status: 400 });
    }
    if (title.trim().length > 240 || excerpt.trim().length > 2000) {
      return NextResponse.json({ success: false, error: 'Title or excerpt exceeds maximum length.' }, { status: 400 });
    }

    const blog = createBlog({
      title: title.trim(),
      slug: typeof slug === 'string' && slug.trim()
        ? slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
        : title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      category: typeof category === 'string' && category.trim() ? category.trim() : 'Tips & Strategy',
      date: typeof date === 'string' && date.trim() ? date.trim() : new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      readTime: typeof readTime === 'string' && readTime.trim() ? readTime.trim() : '5 min read',
      author: typeof author === 'string' && author.trim() ? author.trim() : auth.user?.name || 'RK Academy Master Trainer',
      authorRole: typeof authorRole === 'string' && authorRole.trim() ? authorRole.trim() : 'Senior IELTS Specialist',
      image: typeof image === 'string' && image.trim() ? image.trim() : R2_MEDIA.courses.ieltsUkvi,
      excerpt: excerpt.trim(),
      content: typeof content === 'string' && content.trim() ? content.trim() : excerpt.trim(),
      published: published !== undefined ? Boolean(published) : true,
    });

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Blog Article Created',
        message: `${auth.user!.name} (@${auth.user!.username}) published article "${blog.title}"`,
        href: '/admin/blog',
        module: 'Blog',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    revalidatePath('/blog');
    revalidatePath('/blog/[slug]', 'page');
    revalidatePath('/sitemap.xml');

    return NextResponse.json({ success: true, message: 'Article created successfully.', blog });
  } catch (err) {
    if (err instanceof Error && /already exists/i.test(err.message)) {
      return NextResponse.json({ success: false, error: err.message }, { status: 409 });
    }
    console.error('[Admin Blog Create Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to create article.' }, { status: 500 });
  }
}

// PATCH /api/admin/blog - Update article
export async function PATCH(request: NextRequest) {
  const auth = await checkBlogAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    await syncFromMongoDBIfNeeded(true);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A valid JSON object is required.' }, { status: 400 });
    }
    const { slug, ...rawUpdates } = body as Record<string, unknown>;

    if (typeof slug !== 'string' || !slug.trim()) {
      return NextResponse.json({ success: false, error: 'Article slug is required.' }, { status: 400 });
    }

    const allowedKeys = new Set([
      'title', 'category', 'date', 'readTime', 'author', 'authorRole', 'image', 'excerpt', 'content', 'published',
    ]);
    const updates: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(rawUpdates)) {
      if (!allowedKeys.has(key)) continue;
      if (key === 'published') {
        updates.published = Boolean(val);
      } else if (typeof val === 'string') {
        updates[key] = val.trim();
      }
    }

    const updated = updateBlog(slug.trim(), updates);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Article not found.' }, { status: 404 });
    }

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Blog Article Updated',
        message: `${auth.user!.name} (@${auth.user!.username}) updated article "${updated.title}"`,
        href: '/admin/blog',
        module: 'Blog',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    revalidatePath('/blog');
    revalidatePath('/blog/[slug]', 'page');
    revalidatePath('/sitemap.xml');

    return NextResponse.json({ success: true, message: 'Article updated successfully.', blog: updated });
  } catch (err) {
    console.error('[Admin Blog Update Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to update article.' }, { status: 500 });
  }
}

// DELETE /api/admin/blog
export async function DELETE(request: NextRequest) {
  const auth = await checkBlogAccess(request);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    await syncFromMongoDBIfNeeded(true);
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get('slug');

    if (!slug) {
      return NextResponse.json({ success: false, error: 'Article slug is required.' }, { status: 400 });
    }

    const existing = getAllBlogs().find((b) => b.slug === slug);
    const ok = deleteBlog(slug);
    if (!ok) {
      return NextResponse.json({ success: false, error: 'Article not found.' }, { status: 404 });
    }

    await waitForStorePersistence();

    try {
      notifySuperAdminsOfAdminChange(auth.user!, {
        title: 'Blog Article Deleted',
        message: `${auth.user!.name} (@${auth.user!.username}) deleted article "${existing?.title || slug}"`,
        href: '/admin/blog',
        module: 'Blog',
      });
      await waitForStorePersistence();
    } catch {
      // Best-effort notification
    }

    revalidatePath('/blog');
    revalidatePath('/blog/[slug]', 'page');
    revalidatePath('/sitemap.xml');

    return NextResponse.json({ success: true, message: 'Article deleted successfully.' });
  } catch (err) {
    console.error('[Admin Blog Delete Error]:', err);
    return NextResponse.json({ success: false, error: 'Failed to delete article.' }, { status: 500 });
  }
}
