const { test } = require('node:test');
const assert = require('node:assert/strict');
const base = 'http://127.0.0.1:3189';

async function request(url, method = 'GET', body, cookie) {
  return fetch(base + url, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    redirect: 'manual',
  });
}

async function login(username, password = 'Synthetic-Test-Password-Only') {
  const r = await request('/api/admin/auth/login', 'POST', { username, password });
  assert.equal(r.status, 200, `login failed for ${username}: ${r.status}`);
  return r.headers.get('set-cookie').split(';')[0];
}

test('production public pages, SEO endpoints, health check, redirects, and API validation', async () => {
  for (const page of ['/', '/about', '/ielts-courses', '/trainers', '/blog', '/register', '/contact', '/privacy', '/terms', '/student-success']) {
    const r = await request(page);
    assert.equal(r.status, 200, page);
  }

  const healthRes = await request('/api/health');
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.ok, true);

  const robotsRes = await request('/robots.txt');
  assert.equal(robotsRes.status, 200);
  const robotsText = await robotsRes.text();
  assert.ok(robotsText.includes('https://rkacademy.lk/sitemap.xml'), robotsText);

  const sitemapRes = await request('/sitemap.xml');
  assert.equal(sitemapRes.status, 200);
  const sitemapText = await sitemapRes.text();
  assert.ok(sitemapText.includes('https://rkacademy.lk'), sitemapText);

  const adminRedirect = await request('/admin/dashboard');
  assert.ok([302, 307].includes(adminRedirect.status));
  assert.ok((adminRedirect.headers.get('location') || '').includes('/admin/login'));

  for (const api of ['/api/register', '/api/enquiries']) {
    assert.equal((await request(api, 'POST', {})).status, 400);
    assert.equal((await request(api, 'POST', '{bad-json')).status, 400);
    assert.equal((await request(api, 'GET')).status, 405);
  }

  // Malformed JSON on login returns 400, not 500
  assert.equal((await request('/api/admin/auth/login', 'POST', '{bad-json')).status, 400);
});

test('guest, staff, permitted staff, disabled user, and superadmin API matrix across all routes', async () => {
  const staff = await login('test-staff');
  const admin = await login('test-superadmin');

  for (const mod of ['users', 'courses', 'trainers', 'blog', 'settings', 'enquiries', 'success', 'upload']) {
    assert.equal((await request('/api/admin/' + mod)).status, 401, mod + ' guest GET');
    assert.equal((await request('/api/admin/' + mod, 'GET', undefined, admin)).status, 200, mod + ' superadmin GET');
    assert.equal((await request('/api/admin/' + mod, 'GET', undefined, staff)).status, mod === 'enquiries' ? 200 : 403, mod + ' staff GET');
  }

  // Staff forbidden on write methods for non-permitted modules
  assert.equal((await request('/api/admin/courses', 'POST', { title: 'X', description: 'Y' }, staff)).status, 403);
  assert.equal((await request('/api/admin/courses', 'PATCH', { id: 'x' }, staff)).status, 403);
  assert.equal((await request('/api/admin/courses?id=x', 'DELETE', undefined, staff)).status, 403);
  assert.equal((await request('/api/admin/blog', 'POST', { title: 'X', excerpt: 'Y' }, staff)).status, 403);
  assert.equal((await request('/api/admin/trainers', 'POST', { name: 'X', role: 'Y' }, staff)).status, 403);
  assert.equal((await request('/api/admin/settings', 'PATCH', { tagline: 'X' }, staff)).status, 403);
  assert.equal((await request('/api/admin/success', 'POST', {}, staff)).status, 403);
  assert.equal((await request('/api/admin/success', 'PUT', {}, staff)).status, 403);
  assert.equal((await request('/api/admin/success?type=event&id=x', 'DELETE', undefined, staff)).status, 403);
  assert.equal((await request('/api/admin/enquiries?id=x', 'DELETE', undefined, staff)).status, 403);
  assert.equal((await request('/api/admin/upload?filename=x.png', 'DELETE', undefined, staff)).status, 403);

  // Registration lifecycle, deduplication, and enrollment status assignment
  const courses = await (await request('/api/courses')).json();
  const course = courses.courses[0];
  const body = {
    fullName: 'Synthetic E2E Student',
    firstName: 'Synthetic',
    lastName: 'Student',
    dob: '2001-05-15',
    streetAddress: 'No. 10, Synthetic Road',
    city: 'Kilinochchi',
    stateProvince: 'Northern Province',
    email: 'synthetic-e2e@example.test',
    phone: '0740000099',
    whatsapp: '0740000099',
    coursePreference: course.title,
    termsAccepted: true,
    signature: 'Synthetic E2E Student',
    signatureDate: '2026-12-01',
  };
  assert.equal((await request('/api/register', 'POST', { ...body, termsAccepted: false })).status, 400);
  const response = await request('/api/register', 'POST', body);
  assert.equal(response.status, 201);
  const saved = await response.json();
  assert.ok(saved.data.id);

  // Duplicate retry within 2 minutes returns 200 duplicate without creating second record
  const dupRes = await request('/api/register', 'POST', body);
  assert.equal(dupRes.status, 200);
  const dupJson = await dupRes.json();
  assert.equal(dupJson.duplicate, true);
  assert.equal(dupJson.data.id, saved.data.id);

  // Enquiries PATCH validation & enrollment sequential regNo assignment
  assert.equal((await request('/api/admin/enquiries', 'PATCH', '{bad', admin)).status, 400);
  assert.equal((await request('/api/admin/enquiries', 'PATCH', { id: saved.data.id, status: 'invalid' }, admin)).status, 400);
  const enrollRes = await request('/api/admin/enquiries', 'PATCH', { id: saved.data.id, status: 'enrolled', note: 'Verified' }, admin);
  assert.equal(enrollRes.status, 200);
  const enrollJson = await enrollRes.json();
  assert.match(enrollJson.enquiry.regNo || '', /^RK-\d{4}-\d{4,}$/);

  const enquiries = await (await request('/api/admin/enquiries', 'GET', undefined, admin)).json();
  assert.equal(enquiries.enquiries.filter((e) => e.id === saved.data.id).length, 1);
  assert.equal((await request(`/api/admin/enquiries?id=${saved.data.id}`, 'DELETE', undefined, admin)).status, 200);
  assert.equal((await request(`/api/admin/enquiries?id=${saved.data.id}`, 'DELETE', undefined, admin)).status, 404);

  // Course & Blog publication lifecycle + whitespace validation
  assert.equal((await request('/api/admin/courses', 'POST', { title: '   ', description: 'Y' }, admin)).status, 400);
  const slug = 'synthetic-pub-test-' + Date.now();
  assert.equal((await request('/api/admin/courses', 'POST', { title: 'Synthetic Pub Course', slug, description: 'Synthetic test course', active: true }, admin)).status, 200);
  assert.equal((await request('/api/admin/courses', 'POST', { title: 'Dup', slug, description: 'Dup' }, admin)).status, 409);
  assert.equal((await request(`/ielts-courses/${slug}`)).status, 200);
  assert.equal((await request('/api/admin/courses', 'PATCH', { id: slug, active: false }, admin)).status, 200);
  assert.equal((await request(`/ielts-courses/${slug}`)).status, 404);
  assert.equal((await request(`/api/admin/courses?id=${slug}`, 'DELETE', undefined, admin)).status, 200);

  assert.equal((await request('/api/admin/blog', 'POST', { title: '   ', excerpt: 'Y' }, admin)).status, 400);
  const blogSlug = 'synthetic-blog-' + Date.now();
  assert.equal((await request('/api/admin/blog', 'POST', { title: 'Synthetic Blog', slug: blogSlug, excerpt: 'Synthetic excerpt', published: true }, admin)).status, 200);
  assert.equal((await request(`/blog/${blogSlug}`)).status, 200);
  assert.equal((await request('/api/admin/blog', 'PATCH', { slug: blogSlug, published: false }, admin)).status, 200);
  assert.equal((await request(`/blog/${blogSlug}`)).status, 404);
  assert.equal((await request(`/api/admin/blog?slug=${blogSlug}`, 'DELETE', undefined, admin)).status, 200);

  // Trainers CRUD & validation
  assert.equal((await request('/api/admin/trainers', 'POST', '{bad', admin)).status, 400);
  const tRes = await request('/api/admin/trainers', 'POST', { name: 'Synthetic Trainer', role: 'Lead Coach' }, admin);
  assert.equal(tRes.status, 200);
  const tId = (await tRes.json()).trainer.id;
  assert.equal((await request('/api/admin/trainers', 'PATCH', { id: tId, role: 'Senior Coach' }, admin)).status, 200);
  assert.equal((await request(`/api/admin/trainers?id=${tId}`, 'DELETE', undefined, admin)).status, 200);
  assert.equal((await request(`/api/admin/trainers?id=${tId}`, 'DELETE', undefined, admin)).status, 404);

  // Success stories POST -> PUT -> DELETE -> 404
  assert.equal((await request('/api/admin/success', 'POST', '{bad', admin)).status, 400);
  const sCreate = await request('/api/admin/success', 'POST', {
    type: 'story',
    data: { name: 'Synthetic Reviewer', course: 'IELTS', comment: 'Great coaching', rating: 5 },
  }, admin);
  assert.equal(sCreate.status, 200);
  const storyId = (await sCreate.json()).item.id;
  const sUpdate = await request('/api/admin/success', 'PUT', {
    type: 'story',
    id: storyId,
    updates: { comment: 'Updated great coaching' },
  }, admin);
  assert.equal(sUpdate.status, 200);
  assert.equal((await sUpdate.json()).item.comment, 'Updated great coaching');
  assert.equal((await request(`/api/admin/success?type=story&id=${storyId}`, 'DELETE', undefined, admin)).status, 200);
  assert.equal((await request(`/api/admin/success?type=story&id=${storyId}`, 'DELETE', undefined, admin)).status, 404);

  // Settings allowlist protection
  assert.equal((await request('/api/admin/settings', 'PATCH', '{bad', admin)).status, 400);
  const setRes = await request('/api/admin/settings', 'PATCH', { tagline: 'Synthetic Test Tagline', maxAdmins: 99 }, admin);
  assert.equal(setRes.status, 200);
  assert.equal((await setRes.json()).settings.maxAdmins, 4);

  // Notifications PATCH validation
  assert.equal((await request('/api/admin/notifications', 'PATCH', '{bad', admin)).status, 400);
  assert.equal((await request('/api/admin/notifications', 'PATCH', { markAll: true }, admin)).status, 200);

  // Users CRUD, disabled account immediate session revocation, last-superadmin protection
  assert.equal((await request('/api/admin/users', 'POST', '{bad', admin)).status, 400);
  assert.equal((await request('/api/admin/users', 'PATCH', { id: 'user_test_superadmin', active: false }, admin)).status, 400);
  assert.equal((await request('/api/admin/users?id=user_test_superadmin', 'DELETE', undefined, admin)).status, 400);

  const uCreate = await request('/api/admin/users', 'POST', {
    username: 'temp_staff_test',
    name: 'Temp Staff',
    password: 'TempPassword123',
    role: 'staff',
    permissions: { enquiries: true, courses: true, trainers: false, blog: false, settings: false, testimonials: false },
  }, admin);
  assert.equal(uCreate.status, 200);
  const tempId = (await uCreate.json()).user.id;
  assert.equal((await request('/api/admin/users', 'POST', { username: 'temp_staff_test', password: 'TempPassword123' }, admin)).status, 409);

  const tempCookie = await login('temp_staff_test', 'TempPassword123');
  assert.equal((await request('/api/admin/courses', 'GET', undefined, tempCookie)).status, 200);
  assert.equal((await request('/api/admin/upload', 'GET', undefined, tempCookie)).status, 200);

  // Deactivate temp staff -> existing session immediately rejected with 401, login rejected with 403
  assert.equal((await request('/api/admin/users', 'PATCH', { id: tempId, active: false }, admin)).status, 200);
  assert.equal((await request('/api/admin/courses', 'GET', undefined, tempCookie)).status, 401);
  assert.equal((await request('/api/admin/auth/login', 'POST', { username: 'temp_staff_test', password: 'TempPassword123' })).status, 403);

  assert.equal((await request(`/api/admin/users?id=${tempId}`, 'DELETE', undefined, admin)).status, 200);
  assert.equal((await request(`/api/admin/users?id=${tempId}`, 'DELETE', undefined, admin)).status, 404);

  // Media validation: non-multipart -> 400, empty/corrupt/SVG -> 400, valid PNG -> 200, delete -> 200 -> 404
  assert.equal((await request('/api/admin/upload', 'POST', { notMultipart: true }, admin)).status, 400);
  const validPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const uploadForm = (buf, name, type) => {
    const fd = new FormData();
    fd.append('file', new Blob([buf], { type }), name);
    return fetch(base + '/api/admin/upload', { method: 'POST', headers: { Cookie: admin }, body: fd });
  };
  assert.equal((await uploadForm(Buffer.alloc(0), 'empty.png', 'image/png')).status, 400);
  assert.equal((await uploadForm(Buffer.from('not an image'), 'fake.png', 'image/png')).status, 400);
  assert.equal((await uploadForm(Buffer.from('<svg></svg>'), 'vec.svg', 'image/svg+xml')).status, 400);

  const okUpload = await uploadForm(validPng, 'valid-test.png', 'image/png');
  assert.equal(okUpload.status, 200);
  const fname = (await okUpload.json()).image.filename;
  assert.equal((await request(`/api/admin/upload?filename=${encodeURIComponent(fname)}`, 'DELETE', undefined, admin)).status, 200);
  assert.equal((await request(`/api/admin/upload?filename=${encodeURIComponent(fname)}`, 'DELETE', undefined, admin)).status, 404);

  // Logout & session check
  assert.equal((await request('/api/admin/auth/logout', 'POST', {}, admin)).status, 200);
  assert.equal((await request('/api/admin/auth/me')).status, 401);
});
