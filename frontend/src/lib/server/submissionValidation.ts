const ALLOWED_ENQUIRY_TYPES = new Set(['contact', 'quick-lead', 'student-review']);

function isValidPhone(value: string): boolean {
  return /^\+?[\d\s()-]{9,25}$/.test(value) && /^\d{9,15}$/.test(value.replace(/\D/g, ''));
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

export function validateSubmission(value: unknown, registration: boolean): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return 'A JSON object is required.';
  }

  const body = value as Record<string, unknown>;
  const shortFields = new Set([
    'firstName', 'lastName', 'fullName', 'name', 'city', 'stateProvince',
    'signature', 'referral', 'courseCategory', 'preferredMode', 'type', 'paymentMethod',
  ]);

  for (const [key, field] of Object.entries(body)) {
    if (key === 'termsAccepted') {
      if (typeof field !== 'boolean') return 'Consent must be a boolean.';
    } else if (key === 'totalFee' && typeof field === 'number') {
      if (!Number.isFinite(field) || field < 0) return 'Invalid fee.';
    } else if (typeof field !== 'string' || field.length > 5000) {
      return `Invalid field: ${key}.`;
    } else if (shortFields.has(key) && field.trim().length > 150) {
      return `Field too long: ${key}.`;
    } else if (key === 'email' && field.trim().length > 254) {
      return 'Email address is too long.';
    } else if (key === 'zipCode' && field.trim().length > 20) {
      return 'Zip code is too long.';
    } else if (key === 'streetAddress' && field.trim().length > 300) {
      return 'Street address is too long.';
    }
  }

  const text = (key: string) => (typeof body[key] === 'string' ? (body[key] as string).trim() : '');

  if (!(text('fullName') || text('name') || text('firstName'))) {
    return 'Name is required.';
  }
  if (!isValidPhone(text('phone'))) {
    return 'A valid phone number is required.';
  }
  if (text('whatsapp') && !isValidPhone(text('whatsapp'))) {
    return 'Invalid WhatsApp number.';
  }
  if (text('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text('email'))) {
    return 'Invalid email address.';
  }
  if (text('preferredMode') && !['online', 'offline'].includes(text('preferredMode'))) {
    return 'Invalid study mode.';
  }

  for (const key of ['dob', 'signatureDate']) {
    const date = text(key);
    if (date && !isValidIsoDate(date)) {
      return `Invalid ${key}.`;
    }
  }

  if (!registration) {
    const enquiryType = text('type');
    if (enquiryType && !ALLOWED_ENQUIRY_TYPES.has(enquiryType)) {
      return 'Invalid enquiry type.';
    }
    return null;
  }

  if (!text('firstName') || !text('lastName')) {
    return 'First name and last name are required.';
  }
  if (!text('dob')) {
    return 'Date of birth is required.';
  }
  if (!text('streetAddress') || !text('city') || !text('stateProvince')) {
    return 'Complete address (street, city, and province) is required.';
  }
  if (!text('email')) {
    return 'Email address is required.';
  }
  if (!text('coursePreference')) {
    return 'Course is required.';
  }
  if (body.termsAccepted !== true) {
    return 'Explicit acceptance of the terms is required.';
  }
  if (!text('signature')) {
    return 'Signature is required.';
  }
  if (!text('signatureDate')) {
    return 'Signature date is required.';
  }

  return null;
}
