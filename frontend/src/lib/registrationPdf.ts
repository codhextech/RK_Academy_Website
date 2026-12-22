import { R2_MEDIA } from './constants';

export interface PrintableRegistrationData {
  regNo?: string;
  firstName?: string;
  lastName?: string;
  fullName: string;
  dob?: string;
  streetAddress?: string;
  city?: string;
  stateProvince?: string;
  zipCode?: string;
  email?: string;
  phone: string;
  whatsapp?: string;
  referral?: string;
  courseCategory?: string;
  coursePreference?: string;
  details?: string;
  preferredMode?: 'offline' | 'online' | string;
  duration?: string;
  totalFee?: string | number;
  paymentMethod?: string;
  termsAccepted?: boolean;
  signature?: string;
  signatureDate?: string;
  createdAt?: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCheckboxImgSrc(checked: boolean): string {
  const checkMark = checked
    ? `<path d='M4.2 8.8 L7.1 11.7 L12.8 5.2' fill='none' stroke='%230A3663' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/>`
    : '';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 18 18'><rect x='1.5' y='1.5' width='14.5' height='14.5' rx='2.2' fill='%23ffffff' stroke='%230A3663' stroke-width='1.7'/>${checkMark}</svg>`;
  return `data:image/svg+xml;utf8,${svg}`;
}

function renderSectionHeader(title: string): string {
  return `<div style="background-color: #B8DCF5; color: #0A3663; font-weight: 800; font-size: 11px; line-height: 1.2; padding: 4px 10px 7px 10px; border-radius: 3px; margin-top: 7px; margin-bottom: 5px; text-transform: uppercase; letter-spacing: 0.4px;">${title}</div>`;
}

function renderFieldCell(
  label: string,
  value: string,
  options?: { labelWidth?: string; mono?: boolean; valueColor?: string; boldValue?: boolean; fontSizePx?: number }
): string {
  const labelWidth = options?.labelWidth || '100px';
  const fontFamily = options?.mono ? "'Courier New', Courier, monospace" : 'Arial, Helvetica, sans-serif';
  const color = options?.valueColor || '#0f172a';
  const fontWeight = options?.boldValue ? '700' : '600';
  const fontSize = options?.fontSizePx || 11;
  const safeVal = value ? escapeHtml(value) : '&nbsp;';

  return `
    <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
      <tr>
        <td style="width: ${labelWidth}; font-family: Arial, Helvetica, sans-serif; font-size: 10.5px; font-weight: 700; color: #334155; vertical-align: middle; padding: 0 6px 3px 0; white-space: nowrap;">${escapeHtml(label)} :</td>
        <td style="vertical-align: middle;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="border: 1px solid #94a3b8; background: #ffffff; padding: 3px 8px 6px 8px; height: 23px; vertical-align: middle; font-family: ${fontFamily}; font-size: ${fontSize}px; line-height: 1.2; font-weight: ${fontWeight}; color: ${color};">${safeVal}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;
}

function renderCheckbox(label: string, checked: boolean, gapRight = '16px'): string {
  return `
    <table style="display: inline-table; vertical-align: middle; border-collapse: collapse; margin-right: ${gapRight};">
      <tr>
        <td style="font-family: Arial, Helvetica, sans-serif; font-size: 10.5px; font-weight: 700; color: #334155; vertical-align: middle; padding: 0 4px 2px 0; white-space: nowrap;">${escapeHtml(label)} :</td>
        <td style="vertical-align: middle; padding: 0;">
          <img src="${getCheckboxImgSrc(checked)}" width="14" height="14" alt="" style="display: block; width: 14px; height: 14px;" />
        </td>
      </tr>
    </table>
  `;
}

export function generateRegistrationInnerHtml(data: PrintableRegistrationData): string {
  const hasAssignedRegNo = Boolean(data.regNo && data.regNo.trim());
  const regNumber = hasAssignedRegNo ? data.regNo!.trim() : 'Pending Approval';
  const firstName = data.firstName || data.fullName?.split(' ')[0] || '';
  const lastName = data.lastName || data.fullName?.split(' ').slice(1).join(' ') || '';
  const dateStr =
    data.signatureDate ||
    (data.createdAt
      ? new Date(data.createdAt).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0]);
  const modeText = data.preferredMode === 'online' ? 'Online' : 'Physical';
  const categories = (data.courseCategory || 'English').split(',').map((c) => c.trim());

  return `
  <div style="width: 100%; max-width: 794px; margin: 0 auto; background: #ffffff; padding: 14px 24px 16px 24px; font-family: Arial, Helvetica, sans-serif; color: #0f172a; line-height: 1.25; box-sizing: border-box;">

    <!-- HEADER -->
    <div style="border-bottom: 2px solid #0A3663; padding-bottom: 8px; margin-bottom: 6px;">
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="width: 64px; vertical-align: middle;">
            <img src="${R2_MEDIA.brand.logo}" crossorigin="anonymous" style="width: 60px; height: 60px; object-fit: contain; display: block;" alt="RK Logo" onerror="this.style.display='none'" />
          </td>
          <td style="vertical-align: middle; padding-left: 10px;">
            <div style="font-size: 20px; font-weight: 900; color: #0A3663; letter-spacing: -0.3px; text-transform: uppercase; line-height: 1.1;">RK INTERNATIONAL</div>
            <div style="font-size: 14px; font-weight: 900; color: #0098DA; text-transform: uppercase; line-height: 1.15; margin-top: 1px;">LANGUAGE ACADEMY</div>
            <div style="font-size: 11.5px; font-weight: 800; color: #0A3663; text-transform: uppercase; line-height: 1.2; margin-top: 2px;">Student Registration Form</div>
            <div style="font-size: 9.5px; color: #475569; margin-top: 2px; line-height: 1.35;">
              <strong>T.P:</strong> 074 0224 355 / 076 744 5019 &nbsp;|&nbsp;
              <strong>Email:</strong> rkacademykili@gmail.com<br>
              <strong>Address:</strong> A-9 road, Near Theresamma kovil, Kilinochchi
            </div>
          </td>
          <td style="width: 175px; vertical-align: middle; text-align: right; padding-left: 8px;">
            <div style="border: 2px solid #0A3663; background: #f8fafc; padding: 5px 10px 8px 10px; border-radius: 4px; text-align: center;">
              <div style="font-size: 9px; color: #64748b; font-weight: 700; text-transform: uppercase; line-height: 1.2;">Registration No</div>
              <div style="font-size: ${hasAssignedRegNo ? '14px' : '11.5px'}; font-weight: 900; color: ${hasAssignedRegNo ? '#0098DA' : '#b45309'}; font-family: 'Courier New', Courier, monospace; line-height: 1.25; margin-top: 2px; white-space: nowrap;">${escapeHtml(regNumber)}</div>
            </div>
          </td>
        </tr>
      </table>
    </div>

    <!-- 01. STUDENT INFORMATION -->
    ${renderSectionHeader('01. Student Information')}
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 4px;">
      <tr>
        <td style="width: 52%; padding-right: 10px; vertical-align: middle;">
          ${renderFieldCell('First Name', firstName, { labelWidth: '102px' })}
        </td>
        <td style="width: 48%; padding-left: 6px; vertical-align: middle;">
          ${renderFieldCell('Last Name', lastName, { labelWidth: '94px' })}
        </td>
      </tr>
    </table>
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 3px;">
      <tr>
        <td style="width: 52%; padding-right: 10px; vertical-align: middle;">
          ${renderFieldCell('Date of Birth', data.dob || '', { labelWidth: '102px' })}
        </td>
        <td style="width: 48%; padding-left: 6px; vertical-align: middle;">
          ${renderFieldCell('Registration No', regNumber, {
            labelWidth: '94px',
            mono: true,
            valueColor: hasAssignedRegNo ? '#0098DA' : '#b45309',
            boldValue: true,
            fontSizePx: hasAssignedRegNo ? 11 : 10,
          })}
        </td>
      </tr>
    </table>

    <!-- 02. ADDRESS -->
    ${renderSectionHeader('02. Address')}
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 4px;">
      <tr>
        <td style="width: 52%; padding-right: 10px; vertical-align: middle;">
          ${renderFieldCell('Street Address', data.streetAddress || '', { labelWidth: '102px' })}
        </td>
        <td style="width: 48%; padding-left: 6px; vertical-align: middle;">
          ${renderFieldCell('City', data.city || 'Kilinochchi', { labelWidth: '94px' })}
        </td>
      </tr>
    </table>
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 3px;">
      <tr>
        <td style="width: 52%; padding-right: 10px; vertical-align: middle;">
          ${renderFieldCell('State / Province', data.stateProvince || 'Northern Province', { labelWidth: '102px' })}
        </td>
        <td style="width: 48%; padding-left: 6px; vertical-align: middle;">
          ${renderFieldCell('Zip Code', data.zipCode || '', { labelWidth: '94px' })}
        </td>
      </tr>
    </table>

    <!-- 03. CONTACT INFORMATION -->
    ${renderSectionHeader('03. Contact Information')}
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 3px;">
      <tr>
        <td style="width: 52%; padding-right: 10px; vertical-align: middle;">
          ${renderFieldCell('Email', data.email || '', { labelWidth: '102px' })}
        </td>
        <td style="width: 48%; padding-left: 6px; vertical-align: middle;">
          ${renderFieldCell('Mobile', data.phone || '', { labelWidth: '94px', mono: true })}
        </td>
      </tr>
    </table>

    <!-- 04. REFERRAL DETAILS -->
    ${renderSectionHeader('04. Referral Details')}
    <div style="padding: 1px 2px 3px 2px; line-height: 1.4;">
      ${renderCheckbox('Friends', data.referral === 'Friends', '22px')}
      ${renderCheckbox('Social Media', data.referral === 'Social Media', '22px')}
      ${renderCheckbox('Individual', data.referral === 'Individual', '22px')}
      ${renderCheckbox('Other', Boolean(data.referral && !['Friends', 'Social Media', 'Individual'].includes(data.referral)), '0px')}
    </div>

    <!-- 05. COURSE DETAILS -->
    ${renderSectionHeader('05. Course Details')}
    <div style="padding: 1px 2px 4px 2px; line-height: 1.4;">
      ${renderCheckbox('English', !data.courseCategory || categories.includes('English'), '16px')}
      ${renderCheckbox('Sinhala', categories.includes('Sinhala'), '16px')}
      ${renderCheckbox('Information Technology', categories.includes('Information Technology'), '16px')}
      ${renderCheckbox('French', categories.includes('French'), '16px')}
      ${renderCheckbox('Other', categories.includes('Other'), '0px')}
    </div>
    <div style="margin-bottom: 3px;">
      ${renderFieldCell('Selected Course', data.coursePreference || 'IELTS & UKVI (Academic & General Training)', {
        labelWidth: '102px',
        valueColor: '#0A3663',
        boldValue: true,
      })}
    </div>

    <!-- 06. DETAILS -->
    ${renderSectionHeader('06. Details')}
    <div style="border: 1px solid #94a3b8; padding: 4px 8px 7px 8px; min-height: 30px; font-size: 10.5px; line-height: 1.3; font-style: italic; color: #1e293b; background: #ffffff; border-radius: 2px; margin-bottom: 3px;">
      ${escapeHtml(data.details || 'Regular admission application.')}
    </div>

    <!-- 07, 08, 09, 10 -->
    ${renderSectionHeader('07. Mode of Study &nbsp;|&nbsp; 08. Duration &nbsp;|&nbsp; 09. Course Fees &nbsp;|&nbsp; 10. Payment')}
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 4px;">
      <tr>
        <td style="width: 48%; padding-right: 10px; vertical-align: middle;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="width: 74px; font-size: 10.5px; font-weight: 700; color: #334155; vertical-align: middle; padding-bottom: 2px; white-space: nowrap;">07. Mode :</td>
              <td style="vertical-align: middle;">
                ${renderCheckbox('Physical', modeText === 'Physical', '14px')}
                ${renderCheckbox('Online', modeText === 'Online', '0px')}
              </td>
            </tr>
          </table>
        </td>
        <td style="width: 52%; padding-left: 6px; vertical-align: middle;">
          ${renderFieldCell('08. Duration', data.duration || '8 Weeks', { labelWidth: '86px', boldValue: true })}
        </td>
      </tr>
    </table>
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 3px;">
      <tr>
        <td style="width: 48%; padding-right: 10px; vertical-align: middle;">
          ${renderFieldCell('09. Fees', String(data.totalFee || '45,000 LKR'), { labelWidth: '74px', valueColor: '#047857', boldValue: true })}
        </td>
        <td style="width: 52%; padding-left: 6px; vertical-align: middle;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="width: 86px; font-size: 10.5px; font-weight: 700; color: #334155; vertical-align: middle; padding-bottom: 2px; white-space: nowrap;">10. Payment :</td>
              <td style="vertical-align: middle;">
                ${renderCheckbox('Cash', data.paymentMethod === 'Cash', '8px')}
                ${renderCheckbox('Check', data.paymentMethod === 'Check', '8px')}
                ${renderCheckbox('Card', data.paymentMethod === 'Card', '8px')}
                ${renderCheckbox('Other', data.paymentMethod === 'Other', '0px')}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- 11. TERMS AND CONDITIONS -->
    ${renderSectionHeader('11. Term and conditions :')}
    <div style="border: 1px solid #cbd5e1; padding: 5px 9px 7px 9px; border-radius: 2px; background: #fdfdfd; font-size: 9.2px; color: #1e293b; line-height: 1.28;">
      <div style="margin-bottom: 3px;">
        <strong>1.</strong> I / We certify that the above information provided by me / us is correct.
        <div style="color: #475569; padding-left: 11px; font-size: 8.6px;">என்னால் வழங்கப்பட்ட தகவல்கள் அனைத்தும் உண்மையானவை என உறுதியளிக்கின்றேன்.</div>
      </div>
      <div style="margin-bottom: 3px;">
        <strong>2.</strong> I undertake to submit all the documents in original for verification.
        <div style="color: #475569; padding-left: 11px; font-size: 8.6px;">என்னால் வழங்கப்பட்ட ஆவணங்கள் அனைத்தும் உண்மையானவை</div>
      </div>
      <div style="margin-bottom: 3px;">
        <strong>3.</strong> The admission fee and course fee are strictly non-refundable, and applicants are advised to carefully consider their decision to enroll, as the fees paid are not eligible for reimbursement at any stage of the admission or enrollment process.
        <div style="color: #475569; padding-left: 11px; font-size: 8.6px;">நுழைவுக்கட்டணம் மற்றும் கற்கைநெறி கட்டணம் கண்டிப்பாக மீள்செலுத்தப்பட முடியாது...</div>
      </div>
      <div>
        <strong>4.</strong> Admission offers are valid for a period of one year from the date of acceptance.
        <div style="color: #475569; padding-left: 11px; font-size: 8.6px;">நுழைவுச் சலுகைகள் ஏற்றுக்கொள்ளப்பட்ட நாளிலிருந்து ஒரு வருட காலத்திற்குச் செல்லுபடியாகும்.</div>
      </div>
    </div>

    <!-- SIGNATURE & DATE -->
    <table style="width: 100%; margin-top: 8px; border-collapse: collapse;">
      <tr>
        <td style="width: 44%; vertical-align: bottom;">
          <div style="font-size: 10px; font-weight: 700; color: #475569; margin-bottom: 2px;">Date:</div>
          <div style="border-bottom: 1.5px solid #0A3663; padding: 2px 2px 5px 2px; font-weight: 700; font-family: 'Courier New', Courier, monospace; font-size: 11.5px; line-height: 1.25;">
            ${escapeHtml(dateStr)}
          </div>
        </td>
        <td style="width: 12%;"></td>
        <td style="width: 44%; text-align: right; vertical-align: bottom;">
          <div style="font-size: 10px; font-weight: 700; color: #475569; margin-bottom: 2px;">Signature of student / Guardian:</div>
          <div style="border-bottom: 1.5px solid #0A3663; padding: 2px 2px 5px 2px; font-weight: 800; font-style: italic; font-family: Georgia, serif; font-size: 13px; color: #0A3663; line-height: 1.25;">
            ${escapeHtml(data.signature || data.fullName)}
          </div>
        </td>
      </tr>
    </table>

  </div>
  `;
}

export function generateRegistrationHtml(data: PrintableRegistrationData): string {
  const regNumber = data.regNo?.trim() || 'Pending Approval';
  const inner = generateRegistrationInnerHtml(data);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Student Registration Form - ${escapeHtml(regNumber)} - RK International Language Academy</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm 10mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      background: #ffffff;
      color: #0f172a;
    }
    @media print {
      .no-print { display: none !important; }
      body { background: transparent; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="position: fixed; top: 12px; right: 12px; z-index: 9999; display: flex; gap: 8px;">
    <button onclick="window.print()" style="padding: 10px 18px; background: #0A3663; color: #fff; border: none; border-radius: 8px; font-weight: 700; font-size: 13px; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.15);">
      🖨️ Print / Save as PDF
    </button>
  </div>
  ${inner}
</body>
</html>`;
}

/**
 * Downloads a real, authentic .pdf file directly to the user's computer or mobile phone.
 */
export async function downloadRegistrationPDF(data: PrintableRegistrationData): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    // Dynamic import to avoid SSR issues
    const { default: jsPDF } = await import('jspdf');
    const { default: html2canvas } = await import('html2canvas');

    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.top = '-99999px';
    container.style.left = '-99999px';
    container.style.width = '794px'; // ~210mm A4 at 96 DPI
    container.style.background = '#ffffff';
    container.style.padding = '0';
    container.style.margin = '0';
    container.style.zIndex = '-9999';
    container.style.boxSizing = 'border-box';
    container.innerHTML = generateRegistrationInnerHtml(data);
    document.body.appendChild(container);

    // Wait for images and data-URI SVGs to decode
    const imgs = Array.from(container.querySelectorAll('img'));
    await Promise.race([
      Promise.all(
        imgs.map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true });
            img.addEventListener('error', () => resolve(), { once: true });
          });
        })
      ),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]);
    await new Promise((resolve) => setTimeout(resolve, 100));

    const canvas = await html2canvas(container, {
      scale: 2, // High resolution crisp text & borders
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    });

    document.body.removeChild(container);

    const imgData = canvas.toDataURL('image/jpeg', 0.98);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pdfWidth = 210;
    const pdfHeight = 297;
    const usableHeight = pdfHeight - 4; // 2mm top/bottom safety breathing room
    const imgWidth = pdfWidth;
    const imgHeight = (canvas.height * pdfWidth) / canvas.width;

    // Fit cleanly onto a single A4 page whenever the form fits within 1.25x A4 height
    if (imgHeight <= usableHeight * 1.25) {
      const fitRatio = imgHeight > usableHeight ? usableHeight / imgHeight : 1;
      const drawWidth = imgWidth * fitRatio;
      const drawHeight = imgHeight * fitRatio;
      const offsetX = (pdfWidth - drawWidth) / 2;
      pdf.addImage(imgData, 'JPEG', offsetX, 2, drawWidth, drawHeight);
    } else {
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight;

      while (heightLeft > 8) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
        heightLeft -= pdfHeight;
      }
    }

    const safeFileSuffix = data.regNo?.trim() || 'pending';
    const filename = `RK_Academy_Registration_${safeFileSuffix}.pdf`;
    pdf.save(filename);
  } catch (err) {
    console.error('Error generating PDF download:', err);
    // Fallback: trigger print dialog (which offers Save as PDF)
    printRegistrationForm(data);
  }
}

/**
 * Backwards compatibility alias for downloadRegistrationPDF.
 * Now saves a real .pdf file instead of .html!
 */
export async function downloadRegistrationDocument(data: PrintableRegistrationData): Promise<void> {
  return downloadRegistrationPDF(data);
}

/**
 * Opens a dedicated popup print window with the official document and triggers window.print()
 * (which prompts "Save as PDF" or Print directly in all modern browsers).
 */
export function printRegistrationForm(data: PrintableRegistrationData) {
  const html = generateRegistrationHtml(data);
  const printWindow = window.open('', '_blank', 'width=900,height=1100');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 400);
  }
}
