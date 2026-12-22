import { validateSubmission } from '@/lib/server/submissionValidation';
import { NextRequest, NextResponse } from 'next/server';
import { addEnquiry, notifyEnrollment, syncFromMongoDBIfNeeded, waitForStorePersistence } from '@/lib/server/store';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const validationError = validateSubmission(body, false);
    if (validationError) return NextResponse.json({ success: false, error: validationError }, { status: 400 });
    await syncFromMongoDBIfNeeded(true);

    const saved = addEnquiry({
      type: (body.type || 'contact').trim(),
      fullName: (body.fullName || body.name || 'Anonymous Inquiry').trim(),
      phone: (body.phone || 'Not provided').trim(),
      whatsapp: (body.whatsapp || body.phone || '').trim(),
      email: typeof body.email === 'string' ? body.email.trim() : undefined,
      coursePreference: typeof (body.coursePreference || body.course) === 'string' ? (body.coursePreference || body.course).trim() : undefined,
      preferredMode: body.preferredMode === 'online' ? 'online' : 'offline',
      message: typeof body.message === 'string' ? body.message.trim() : undefined,
    });

    await waitForStorePersistence();

    try {
      notifyEnrollment({
        studentName: saved.fullName,
        course: saved.coursePreference || 'General Inquiry',
        mode: saved.preferredMode === 'online' ? 'Online' : 'In-Person',
        isRegistration: false,
      });
      await waitForStorePersistence();
    } catch (notifErr) {
      console.warn('[Inquiry Notification Warning]:', notifErr instanceof Error ? notifErr.message : 'Notification failed');
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Inquiry saved successfully.',
        data: saved,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Inquiry processing error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process inquiry' },
      { status: 500 }
    );
  }
}
