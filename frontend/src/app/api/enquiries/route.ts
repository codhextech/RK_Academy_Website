import { NextRequest, NextResponse } from 'next/server';
import { addEnquiry, notifyEnrollment, syncFromMongoDBIfNeeded, waitForStorePersistence } from '@/lib/server/store';

export async function POST(request: NextRequest) {
  try {
    await syncFromMongoDBIfNeeded();
    const body = await request.json();
    console.log('[RK Academy API] New Inquiry Received:', body);

    const saved = addEnquiry({
      type: body.type || 'contact',
      fullName: body.fullName || body.name || 'Anonymous Inquiry',
      phone: body.phone || 'Not provided',
      whatsapp: body.whatsapp || body.phone,
      email: body.email,
      coursePreference: body.coursePreference || body.course,
      preferredMode: body.preferredMode || 'offline',
      message: body.message,
    });

    notifyEnrollment({
      studentName: saved.fullName,
      course: saved.coursePreference || 'General Inquiry',
      mode: saved.preferredMode === 'online' ? 'Online' : 'In-Person',
      isRegistration: false,
    });
    await waitForStorePersistence();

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
