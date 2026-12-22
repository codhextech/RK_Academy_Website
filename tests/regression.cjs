const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, filename);
const { validateSubmission } = require('../frontend/src/lib/server/submissionValidation.ts');
const valid = {
  fullName: 'Synthetic Student',
  firstName: 'Synthetic',
  lastName: 'Student',
  dob: '2001-05-15',
  streetAddress: 'No. 10, Synthetic Street',
  city: 'Kilinochchi',
  stateProvince: 'Northern Province',
  phone: '+94740000000',
  whatsapp: '+94740000000',
  email: 'student@example.test',
  coursePreference: 'Test course',
  termsAccepted: true,
  signature: 'Synthetic Student',
  signatureDate: '2026-12-01',
};
test('submission boundaries and explicit consent', () => {
  assert.equal(validateSubmission(valid, true), null);
  for (const body of [
    null, [], {},
    {...valid, termsAccepted: false},
    {...valid, termsAccepted: 'true'},
    {...valid, phone: '123'},
    {...valid, whatsapp: '123'},
    {...valid, email: 'bad'},
    {...valid, email: ''},
    {...valid, dob: ''},
    {...valid, dob: '2026-02-30'},
    {...valid, streetAddress: ''},
    {...valid, firstName: ''},
    {...valid, lastName: ''},
    {...valid, signatureDate: 'bad-date'},
    {...valid, fullName: 42},
  ]) assert.ok(validateSubmission(body, true));
  assert.ok(validateSubmission({ fullName: 'Lead', phone: '0740000000', type: 'register' }, false));
  assert.equal(validateSubmission({ fullName: 'Lead', phone: '0740000000', type: 'contact' }, false), null);
  const { termsAccepted, ...missingConsent } = valid;
  assert.ok(validateSubmission(missingConsent, true));
});
test('local persistence, safe reads, empty collections, and backup restore', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rk-regression-'));
  process.env.RK_DATA_DIR = dir;
  delete process.env.MONGODB_URI;
  delete process.env.RK_BOOTSTRAP_PASSWORD;
  const fixture = { users: [], settings: { academyName: 'Synthetic' }, courses: [], trainers: [], blogs: [], enquiries: [], examResults: [{ id: 'res-1', scorecardImage: '/images/test.png' }], events: [], stories: [], notifications: [] };
  const file = path.join(dir, 'store.json');
  fs.writeFileSync(file, JSON.stringify(fixture));
  const store = require('../frontend/src/lib/server/store.ts');
  const before = fs.readFileSync(file, 'utf8');
  await store.syncFromMongoDBIfNeeded(true);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
  assert.equal(store.getStore().examResults[0].id, 'res-1');
  assert.equal(store.getAllCourses().length, 0);
  store.addEnquiry({type:'contact',fullName:'Synthetic',phone:'0740000000'});
  await store.waitForStorePersistence();
  assert.equal(JSON.parse(fs.readFileSync(file)).enquiries.length, 1);
  const backup = path.join(dir, 'backup.json');
  const restored = path.join(dir, 'restored.json');
  execFileSync(process.execPath, ['scripts/store-backup.mjs', 'backup', file, backup]);
  execFileSync(process.execPath, ['scripts/store-backup.mjs', 'restore', backup, restored]);
  assert.deepEqual(JSON.parse(fs.readFileSync(restored)), JSON.parse(fs.readFileSync(file)));
  const damaged = JSON.parse(fs.readFileSync(backup)); damaged.data.enquiries=[]; fs.writeFileSync(backup, JSON.stringify(damaged));
  assert.throws(() => execFileSync(process.execPath, ['scripts/store-backup.mjs', 'restore', backup, path.join(dir,'bad.json')], {stdio:'pipe'}));
  assert.throws(() => execFileSync(process.execPath, ['scripts/store-backup.mjs', 'restore', backup, restored], {stdio:'pipe'}));

  // Duplicate course and blog slug rejection
  store.createCourse({ title: 'Dup Course', slug: 'dup-course', category: 'English & Exams', duration: '4 Weeks', modes: 'Online', description: 'Desc', active: true });
  await store.waitForStorePersistence();
  assert.throws(() => store.createCourse({ title: 'Dup Course 2', slug: 'dup-course', category: 'English & Exams', duration: '4 Weeks', modes: 'Online', description: 'Desc', active: true }), /already exists/i);
  store.createBlog({ title: 'Dup Blog', slug: 'dup-blog', category: 'Tips', date: 'Dec 2026', readTime: '2 min', author: 'Test', authorRole: 'Staff', image: '/test.png', excerpt: 'Ex', content: 'Body', published: true });
  await store.waitForStorePersistence();
  assert.throws(() => store.createBlog({ title: 'Dup Blog 2', slug: 'dup-blog', category: 'Tips', date: 'Dec 2026', readTime: '2 min', author: 'Test', authorRole: 'Staff', image: '/test.png', excerpt: 'Ex', content: 'Body', published: true }), /already exists/i);

  // Stale lock recovery (>30s old)
  const lockPath = `${file}.lock`;
  fs.writeFileSync(lockPath, 'stale');
  const staleTime = new Date(Date.now() - 40000);
  fs.utimesSync(lockPath, staleTime, staleTime);
  store.addEnquiry({ type: 'contact', fullName: 'Lock Recovery', phone: '0740000000' });
  await store.waitForStorePersistence();
  assert.equal(fs.existsSync(lockPath), false);

  // A failed atomic replacement must reject the write, never report success.
  fs.renameSync(file, path.join(dir, 'saved.json'));
  fs.mkdirSync(file);
  store.addEnquiry({type:'contact',fullName:'Failure fixture',phone:'0740000000'});
  await assert.rejects(store.waitForStorePersistence());
});
