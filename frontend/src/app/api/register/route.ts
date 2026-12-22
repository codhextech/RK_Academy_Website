import { validateSubmission } from '@/lib/server/submissionValidation';
import { NextRequest, NextResponse } from 'next/server';
import {
  getAllCourses,
  addEnquiry,
  findRecentDuplicateRegistration,
  notifyEnrollment,
  syncFromMongoDBIfNeeded,
  waitForStorePersistence,
} from '@/lib/server/store';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const validationError = validateSubmission(body, true);
    if (validationError) return NextResponse.json({ success: false, error: validationError }, { status: 400 });
    await syncFromMongoDBIfNeeded(true);

    const coursePreference = (body.coursePreference || '').trim();
    if (!getAllCourses().some(course => course.active !== false && course.title === coursePreference)) {
      return NextResponse.json({ success: false, error: 'Select an available course.' }, { status: 400 });
    }

    const firstName = (body.firstName || '').trim();
    const lastName = (body.lastName || '').trim();
    const fullName = body.fullName?.trim() || `${firstName} ${lastName}`.trim() || 'New Student';
    const email = (body.email || '').trim();
    const phone = (body.phone || '').trim();
    const whatsapp = (body.whatsapp || body.phone || '').trim();

    // Prevent accidental duplicate registrations from double-clicks or retries within 2 minutes
    const duplicate = findRecentDuplicateRegistration({ email, phone, coursePreference });
    if (duplicate) {
      return NextResponse.json(
        {
          success: true,
          duplicate: true,
          message: 'Registration already received. Admissions will contact you to confirm enrollment.',
          data: duplicate,
        },
        { status: 200 }
      );
    }

    // Do NOT assign an official Registration Number on submission.
    // Sequential numbers (RK-YYYY-0001...) are assigned only when an admin marks the student as "enrolled".
    const saved = addEnquiry({
      type: 'register',
      firstName,
      lastName,
      fullName,
      dob: (body.dob || '').trim(),
      streetAddress: (body.streetAddress || '').trim(),
      city: (body.city || 'Kilinochchi').trim(),
      stateProvince: (body.stateProvince || 'Northern Province').trim(),
      zipCode: (body.zipCode || '').trim(),
      email,
      phone,
      whatsapp,
      referral: (body.referral || 'Social Media').trim(),
      courseCategory: (body.courseCategory || 'English').trim(),
      coursePreference,
      details: (body.details || '').trim(),
      message: (body.message || body.details || `Registered for ${coursePreference} (${body.preferredMode === 'online' ? 'Online' : 'Physical'})`).trim(),
      preferredMode: body.preferredMode === 'online' ? 'online' : 'offline',
      duration: (body.duration || '8 Weeks (60+ Hours)').trim(),
      totalFee: typeof body.totalFee === 'string' ? body.totalFee.trim() : (body.totalFee ?? ''),
      paymentMethod: (body.paymentMethod || 'Cash').trim(),
      termsAccepted: body.termsAccepted === true,
      signature: (body.signature || fullName).trim(),
      signatureDate: (body.signatureDate || new Date().toISOString().split('T')[0]).trim(),
    });

    // Wait for durable registration persistence FIRST
    await waitForStorePersistence();

    // Admin notification is best-effort so a notification error never causes a retry duplicate
    try {
      notifyEnrollment({
        studentName: fullName,
        course: saved.coursePreference || 'Course',
        mode: saved.preferredMode === 'online' ? 'Online' : 'In-Person',
        isRegistration: true,
      });
      await waitForStorePersistence();
    } catch (notifErr) {
      console.warn('[Register Notification Warning]:', notifErr instanceof Error ? notifErr.message : 'Notification failed');
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Registration received successfully. Admissions will contact you to confirm enrollment.',
        data: saved,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Registration processing error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process student registration form' },
      { status: 500 }
    );
  }
}
