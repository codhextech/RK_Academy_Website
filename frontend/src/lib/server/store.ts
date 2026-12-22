import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { ACADEMY_COURSES, CourseDetail } from '../coursesData';
import { ACADEMY_FACULTY_AND_STAFF } from '../trainersData';
import { BLOG_POSTS } from '../blogData';
import {
  ExamResultItem,
  AcademyEventItem,
  StudentStoryItem,
  INITIAL_EXAM_RESULTS,
  INITIAL_ACADEMY_EVENTS,
  INITIAL_STUDENT_STORIES,
} from '../successData';
import { R2_MEDIA, resolveAcademyImage } from '../constants';
import { connectToDatabase } from './mongodb';

export interface AdminPermissions {
  enquiries: boolean;
  courses: boolean;
  trainers: boolean;
  blog: boolean;
  settings: boolean;
  testimonials: boolean;
}

export interface AdminUser {
  id: string;
  username: string; // Used for login (no email needed)
  name: string;     // Display name (e.g. "Director RK" or "Staff Sarah")
  passwordHash: string;
  role: 'superadmin' | 'staff';
  permissions: AdminPermissions;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export const MAX_ADMIN_ACCOUNTS = 4;

export interface AcademySettings {
  maxAdmins: number; // Fixed maximum admin account limit (4)
  lastRegistrationSeq?: number; // Monotonic student registration counter across years
  registrationSeqRepaired?: boolean; // One-time compaction after persistedSnapshot fix
  academyName: string;
  tagline: string;
  phone: string;      // Combined display (e.g. 074 0224 355 / 076 744 5019)
  phone1: string;     // Mobile 1 / Hotline 1
  phone2: string;     // Mobile 2 / Hotline 2
  whatsapp: string;
  email: string;
  address: string;
  officeHours: string;
  announcement: string;
  logoUrl?: string;
  watermarkUrl?: string;
  heroClassroomUrl?: string;
  campusImageUrl?: string;
}

export interface InquiryItem {
  id: string;
  type: 'contact' | 'register' | 'quick-lead';
  // Official Registration Form fields (Matching RK Academy Paper Form)
  regNo?: string;                  // 01. Registration. No
  firstName?: string;              // 01. First Name
  lastName?: string;               // 01. Last Name
  fullName: string;                // Full Name
  dob?: string;                    // 01. Date of Birth
  streetAddress?: string;          // 02. Address - Street Address
  city?: string;                   // 02. Address - City
  stateProvince?: string;          // 02. Address - State / Province
  zipCode?: string;                // 02. Address - Zip Code
  email?: string;                  // 03. Contact - Email
  phone: string;                   // 03. Contact - Mobile
  whatsapp?: string;               // 03. Contact - WhatsApp
  referral?: string;               // 04. Referral Details (Friends / Social Media / Individual / Other)
  courseCategory?: string;         // 05. Course Details (English / Sinhala / Information Technology / French / Other)
  coursePreference?: string;       // Specific Course Title
  details?: string;                // 06. Details / Background / Goals
  message?: string;                // Additional notes or remarks
  preferredMode?: 'offline' | 'online'; // 07. Mode of Study (Physical / Online)
  duration?: string;               // 08. Duration
  totalFee?: string | number;      // 09. Course Fees Total
  paymentMethod?: 'cash' | 'check' | 'card' | 'other' | string; // 10. Method of Payment
  termsAccepted?: boolean;         // 11. Term and conditions
  signature?: string;              // 11. Signature of student/Guardian
  signatureDate?: string;          // 11. Date
  status: 'new' | 'contacted' | 'enrolled' | 'lost';
  notes: {
    id: string;
    text: string;
    author: string;
    createdAt: string;
  }[];
  createdAt: string;
}

export interface CourseModuleItem {
  number: string;
  title: string;
  description: string;
  topics?: string[];
  durationHours?: number;
}

export interface AdminCourse {
  id: string;
  slug: string;
  title: string;
  shortTitle?: string;
  category: string;
  tag?: string;
  duration: string;
  modes: string;
  campus?: string;
  admissionsStatus?: string;
  feeLKR?: number;
  targetAudience?: string;
  description: string;
  longDescription?: string;
  curriculumHighlights?: string[];
  modules?: CourseModuleItem[];
  image?: string;
  active: boolean;
  updatedAt: string;
}

export interface AdminTrainer {
  id: string;
  name: string;
  role: string;
  badge: string;
  image: string;
  organizationOrUniversity?: string;
  qualifications: string[];
  specialties: string[];
  active: boolean;
  updatedAt: string;
}

export interface AdminBlog {
  slug: string;
  title: string;
  category: string;
  date: string;
  readTime: string;
  author: string;
  authorRole: string;
  image: string;
  excerpt: string;
  content?: string;
  published: boolean;
  updatedAt: string;
}

export interface AdminNotification {
  id: string;
  type: 'enrollment' | 'admin_change';
  audience: 'all_admins' | 'superadmin_only';
  title: string;
  message: string;
  href: string;
  actorId?: string;
  actorName?: string;
  actorUsername?: string;
  module?: string;
  readBy: string[];
  createdAt: string;
}

export interface StoreData {
  users: AdminUser[];
  settings: AcademySettings;
  enquiries: InquiryItem[];
  courses: AdminCourse[];
  trainers: AdminTrainer[];
  blogs: AdminBlog[];
  examResults?: ExamResultItem[];
  events?: AcademyEventItem[];
  stories?: StudentStoryItem[];
  notifications?: AdminNotification[];
}

const DATA_DIR = process.env.RK_DATA_DIR || path.join(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

// Ensure data directory exists (used only in non-Vercel local storage mode)
function ensureDataDir() {
  if (!fs.existsSync(/*turbopackIgnore: true*/ DATA_DIR)) {
    fs.mkdirSync(/*turbopackIgnore: true*/ DATA_DIR, { recursive: true });
  }
}

// Initial seed data
function getInitialStore(): StoreData {
  if (process.env.RK_BOOTSTRAP_PASSWORD && process.env.RK_BOOTSTRAP_PASSWORD.length < 16) throw new Error('Bootstrap password must contain at least 16 characters.');
  const initialPasswordHash = process.env.RK_BOOTSTRAP_PASSWORD ? bcrypt.hashSync(process.env.RK_BOOTSTRAP_PASSWORD, 12) : '';

  const initialCourses: AdminCourse[] = ACADEMY_COURSES.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    shortTitle: c.shortTitle,
    category: c.category,
    tag: c.tag,
    duration: c.duration,
    modes: c.modes,
    targetAudience: c.targetAudience,
    description: c.description,
    longDescription: c.longDescription || c.description,
    campus: c.campus || 'A-9 Road, Kilinochchi',
    admissionsStatus: c.admissionsStatus || 'Now Enrolling',
    image: c.image,
    curriculumHighlights: c.curriculumHighlights ? [...c.curriculumHighlights] : [],
    modules: c.modules
      ? c.modules.map((m) => ({
        number: m.number,
        title: m.title,
        description: m.description,
        topics: m.topics ? [...m.topics] : [],
        durationHours: m.durationHours,
      }))
      : [],
    active: true,
    updatedAt: new Date().toISOString(),
  }));

  const initialTrainers: AdminTrainer[] = ACADEMY_FACULTY_AND_STAFF.map((t) => ({
    id: t.id,
    name: t.name,
    role: t.role,
    badge: t.badge,
    image: t.image,
    organizationOrUniversity: t.organizationOrUniversity || 'RK International Language Academy',
    qualifications: [...t.qualifications],
    specialties: [...t.specialties],
    active: true,
    updatedAt: new Date().toISOString(),
  }));

  const initialBlogs: AdminBlog[] = BLOG_POSTS.map((b) => ({
    slug: b.slug,
    title: b.title,
    category: b.category,
    date: b.date,
    readTime: b.readTime,
    author: b.author,
    authorRole: b.authorRole,
    image: b.image,
    excerpt: b.excerpt,
    content: b.excerpt,
    published: true,
    updatedAt: new Date().toISOString(),
  }));

  return {
    users: initialPasswordHash ? [
      {
        id: 'user_superadmin_01',
        username: 'superadmin',
        name: 'Academy Director (Super Admin)',
        passwordHash: initialPasswordHash,
        role: 'superadmin',
        permissions: {
          enquiries: true,
          courses: true,
          trainers: true,
          blog: true,
          settings: true,
          testimonials: true,
        },
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ] : [],
    settings: {
      maxAdmins: MAX_ADMIN_ACCOUNTS,
      academyName: 'RK International Language Academy',
      tagline: 'The Way of Success - IELTS & English Academy',
      phone: '074 0224 355 / 076 744 5019',
      phone1: '074 0224 355',
      phone2: '076 744 5019',
      whatsapp: '94740224355',
      email: 'rkacademykili@gmail.com',
      address: 'A-9 Road, Near Theresamma Kovil, Kilinochchi',
      officeHours: 'Monday – Saturday: 8:30 AM – 6:00 PM',
      announcement: 'Admissions open for next weekend & weekday IELTS batches! Register online for special fee discount.',
      logoUrl: R2_MEDIA.brand.logo,
      watermarkUrl: R2_MEDIA.brand.watermark,
      heroClassroomUrl: R2_MEDIA.brand.heroClassroom,
      campusImageUrl: R2_MEDIA.brand.campusWorkshop,
    },
    enquiries: [],
    courses: initialCourses,
    trainers: initialTrainers,
    blogs: initialBlogs,
    examResults: [...INITIAL_EXAM_RESULTS],
    events: [...INITIAL_ACADEMY_EVENTS],
    stories: [...INITIAL_STUDENT_STORIES],
  };
}

// Shared runtime state across Next.js server chunks for the same STORE_PATH
interface StoreRuntimeState {
  memoryStore: StoreData | null;
  persistedSnapshot: StoreData | null;
  lastMongoSyncTime: number;
  lastLocalMtimeMs: number;
  pendingWritePromise: Promise<void> | null;
  pendingReadPromise: Promise<StoreData> | null;
  mongoHasSettingsDoc: boolean;
}

const globalForStore = globalThis as typeof globalThis & {
  __rkStoreStates?: Record<string, StoreRuntimeState>;
};
if (!globalForStore.__rkStoreStates) {
  globalForStore.__rkStoreStates = {};
}
const storeState: StoreRuntimeState = (globalForStore.__rkStoreStates[STORE_PATH] ??= {
  memoryStore: null,
  persistedSnapshot: null,
  lastMongoSyncTime: 0,
  lastLocalMtimeMs: 0,
  pendingWritePromise: null,
  pendingReadPromise: null,
  mongoHasSettingsDoc: false,
});

export function getStore(): StoreData {
  if (storeState.memoryStore) {
    return storeState.memoryStore;
  }

  ensureDataDir();

  if (!fs.existsSync(STORE_PATH)) {
    const initial = getInitialStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    storeState.memoryStore = initial;
    storeState.persistedSnapshot = structuredClone(initial);
    storeState.lastLocalMtimeMs = fs.statSync(STORE_PATH).mtimeMs;
    return initial;
  }

  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);

    // Reads must never migrate, reseed, or overwrite persisted business data.
    for (const key of ['users', 'courses', 'trainers', 'blogs', 'enquiries', 'examResults', 'events', 'stories', 'notifications']) {
      if (!Array.isArray(parsed[key])) parsed[key] = [];
    }
    storeState.memoryStore = parsed;
    storeState.persistedSnapshot = structuredClone(parsed);
    storeState.lastLocalMtimeMs = fs.statSync(STORE_PATH).mtimeMs;
    return storeState.memoryStore!;
  } catch (err) {
    throw new Error('Unable to read persisted store', { cause: err });
  }
}

const SYNC_TTL_MS = 15000;

function stripMongoDoc<T extends object>(doc: T): T {
  if (!doc || typeof doc !== 'object') return doc;
  const copy = { ...(doc as Record<string, unknown>) };
  delete copy._id;
  return copy as T;
}

function stripMongoIds<T extends object>(docs: T[]): T[] {
  return docs.map((d) => stripMongoDoc(d));
}

export type StoreCollectionKey =
  | 'settings'
  | 'courses'
  | 'trainers'
  | 'blogs'
  | 'users'
  | 'enquiries'
  | 'examResults'
  | 'events'
  | 'stories'
  | 'notifications';

const collectionNames: Record<StoreCollectionKey, string> = {
  settings: 'settings', courses: 'courses', trainers: 'trainers', blogs: 'blogs',
  users: 'users', enquiries: 'enquiries', examResults: 'examresults',
  events: 'events', stories: 'stories', notifications: 'notifications',
};

function cleanForStorage<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function acquireFileLock(lockPath: string): number {
  const maxAttempts = 20;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return fs.openSync(lockPath, 'wx', 0o600);
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== 'EEXIST') throw err;
      try {
        const stats = fs.statSync(lockPath);
        if (Date.now() - stats.mtimeMs > 30000) {
          fs.unlinkSync(lockPath);
          continue;
        }
      } catch {
        continue;
      }
      const waitUntil = Date.now() + 25;
      while (Date.now() < waitUntil) {
        // brief spin wait for concurrent local lock release
      }
    }
  }
  throw new Error('Storage is busy. Please retry.');
}

async function persistChanges(before: StoreData, after: StoreData, key?: StoreCollectionKey) {
  if (!process.env.MONGODB_URI) {
    if (process.env.VERCEL) {
      throw new Error('MONGODB_URI is required for durable persistence on Vercel.');
    }
    ensureDataDir();
    const lock = `${STORE_PATH}.lock`;
    const descriptor = acquireFileLock(lock);
    try {
      const current = fs.existsSync(STORE_PATH)
        ? (JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as StoreData)
        : ({} as StoreData);
      const keys = key ? [key] : Object.keys(collectionNames) as StoreCollectionKey[];
      for (const name of keys) {
        if (JSON.stringify(current[name] ?? []) !== JSON.stringify(before[name] ?? [])) {
          throw new Error('Storage changed concurrently. Reload and retry.');
        }
      }
      const merged = key ? { ...current, [key]: after[key] } : after;
      const temporary = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(temporary, JSON.stringify(merged, null, 2), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(temporary, STORE_PATH);
      storeState.lastLocalMtimeMs = fs.statSync(STORE_PATH).mtimeMs;
    } finally {
      try {
        fs.closeSync(descriptor);
      } finally {
        if (fs.existsSync(lock)) fs.unlinkSync(lock);
      }
    }
    return;
  }
  const connection = await connectToDatabase();
  if (!connection?.connection.db) throw new Error('Database unavailable; changes were not saved.');
  const db = connection.connection.db;
  const session = await connection.startSession();
  try {
    await session.withTransaction(async () => {
      for (const name of key ? [key] : Object.keys(collectionNames) as StoreCollectionKey[]) {
        const collection = db.collection(collectionNames[name]);
        if (name === 'settings') {
          const nextSettings = cleanForStorage(after.settings);
          if (!storeState.mongoHasSettingsDoc) {
            const count = await collection.countDocuments({}, { session });
            if (count === 0) {
              await collection.insertOne({ ...nextSettings, _id: 'academy_settings' as never }, { session });
              storeState.mongoHasSettingsDoc = true;
              continue;
            }
          }
          const result = await collection.replaceOne(
            { ...cleanForStorage(before.settings) }, { ...nextSettings }, { session }
          );
          if (!result.matchedCount) throw new Error('Settings changed concurrently. Reload and retry.');
          storeState.mongoHasSettingsDoc = true;
          continue;
        }
        const oldItems = cleanForStorage((before[name] || []) as unknown as Record<string, unknown>[]);
        const newItems = cleanForStorage((after[name] || []) as unknown as Record<string, unknown>[]);
        const identity = name === 'blogs' ? 'slug' : 'id';
        const oldById = new Map(oldItems.map(item => [item[identity], item]));
        const newById = new Map(newItems.map(item => [item[identity], item]));
        for (const item of newItems) {
          const previous = oldById.get(item[identity]);
          if (!previous) {
            await collection.insertOne({ ...item, _id: String(item[identity]) as never }, { session });
          } else if (JSON.stringify(previous) !== JSON.stringify(item)) {
            const result = await collection.replaceOne({ ...previous }, { ...item }, { session });
            if (!result.matchedCount) throw new Error('Record changed concurrently. Reload and retry.');
          }
        }
        for (const item of oldItems) {
          if (!newById.has(item[identity])) {
            const result = await collection.deleteOne({ ...item }, { session });
            if (!result.deletedCount) throw new Error('Record changed concurrently. Reload and retry.');
          }
        }
      }
    });
  } finally {
    await session.endSession();
  }
}

export async function waitForStorePersistence(): Promise<void> {
  const write = storeState.pendingWritePromise;
  if (!write) return;
  try {
    await write;
  } catch (error) {
    storeState.memoryStore = null;
    storeState.persistedSnapshot = null;
    storeState.lastMongoSyncTime = 0;
    throw error;
  } finally {
    if (storeState.pendingWritePromise === write) storeState.pendingWritePromise = null;
  }
}

export function saveStore(store: StoreData, onlyCollection?: StoreCollectionKey) {
  const before = structuredClone(storeState.persistedSnapshot || store);
  const after = onlyCollection
    ? {
        ...structuredClone(before),
        [onlyCollection]: structuredClone(store[onlyCollection]),
      }
    : structuredClone(store);
  storeState.persistedSnapshot = after;
  storeState.memoryStore = store;
  const previous = storeState.pendingWritePromise || Promise.resolve();
  const write = previous.then(() => persistChanges(before, after, onlyCollection));
  storeState.pendingWritePromise = write;
  // Keep the rejection observable by waitForStorePersistence without an unhandled rejection.
  void write.catch(() => { storeState.lastMongoSyncTime = 0; });
}

export async function syncFromMongoDBIfNeeded(force = false): Promise<StoreData> {
  if (storeState.pendingWritePromise) await waitForStorePersistence();

  if (!process.env.MONGODB_URI) {
    const mtimeMs = fs.existsSync(STORE_PATH) ? fs.statSync(STORE_PATH).mtimeMs : 0;
    if (force || !storeState.memoryStore || mtimeMs !== storeState.lastLocalMtimeMs) {
      storeState.memoryStore = null;
    }
    const localStore = getStore();
    storeState.lastMongoSyncTime = Date.now();
    return localStore;
  }

  if (!force && storeState.memoryStore && Date.now() - storeState.lastMongoSyncTime < SYNC_TTL_MS) {
    return storeState.memoryStore;
  }

  if (storeState.pendingReadPromise) {
    return storeState.pendingReadPromise;
  }

  storeState.pendingReadPromise = (async () => {
    const localStore = getStore();
    try {
      const mongooseInstance = await connectToDatabase();
      if (!mongooseInstance || !mongooseInstance.connection?.db) {
        if (process.env.MONGODB_URI) throw new Error('Configured database unavailable.');
        storeState.lastMongoSyncTime = Date.now();
        return localStore;
      }

      const db = mongooseInstance.connection.db;
      const [
        mongoSettings,
        mongoCourses,
        mongoTrainers,
        mongoBlogs,
        mongoUsers,
        mongoEnquiries,
        mongoExamResults,
        mongoEvents,
        mongoStories,
        mongoNotifications,
      ] = await Promise.all([
        db.collection('settings').findOne({}),
        db.collection('courses').find({}).toArray(),
        db.collection('trainers').find({}).toArray(),
        db.collection('blogs').find({}).toArray(),
        db.collection('users').find({}).toArray(),
        db.collection('enquiries').find({}).toArray(),
        db.collection('examresults').find({}).toArray(),
        db.collection('events').find({}).toArray(),
        db.collection('stories').find({}).toArray(),
        db.collection('notifications').find({}).toArray(),
      ]);

      const nextStore: StoreData = {
        ...localStore,
      };

      storeState.mongoHasSettingsDoc = Boolean(mongoSettings);
      if (mongoSettings) nextStore.settings = stripMongoDoc(mongoSettings) as unknown as AcademySettings;
      nextStore.courses = stripMongoIds(mongoCourses) as unknown as AdminCourse[];
      nextStore.trainers = stripMongoIds(mongoTrainers) as unknown as AdminTrainer[];
      nextStore.blogs = stripMongoIds(mongoBlogs) as unknown as AdminBlog[];
      nextStore.users = stripMongoIds(mongoUsers) as unknown as AdminUser[];
      nextStore.enquiries = stripMongoIds(mongoEnquiries) as unknown as InquiryItem[];
      nextStore.examResults = stripMongoIds(mongoExamResults) as unknown as ExamResultItem[];
      nextStore.events = stripMongoIds(mongoEvents) as unknown as AcademyEventItem[];
      nextStore.stories = stripMongoIds(mongoStories) as unknown as StudentStoryItem[];
      nextStore.notifications = stripMongoIds(mongoNotifications) as unknown as AdminNotification[];
      storeState.memoryStore = nextStore;
      storeState.persistedSnapshot = structuredClone(nextStore);
      storeState.lastMongoSyncTime = Date.now();

      return nextStore;
    } catch (err) {
      throw new Error('Unable to load authoritative storage', { cause: err });
    } finally {
      storeState.pendingReadPromise = null;
    }
  })();

  return storeState.pendingReadPromise;
}

// --- USER OPERATIONS ---
export function findUserByUsername(username: string): AdminUser | undefined {
  const store = getStore();
  const clean = username.trim().toLowerCase();
  return store.users.find((u) => u.username.toLowerCase() === clean);
}

export function findUserById(id: string): AdminUser | undefined {
  const store = getStore();
  return store.users.find((u) => u.id === id);
}

export function getAllUsers(): Omit<AdminUser, 'passwordHash'>[] {
  const store = getStore();
  return store.users.map(({ passwordHash, ...rest }) => rest);
}

export function createAdminUser(userData: {
  username: string;
  name: string;
  password: string;
  role: 'superadmin' | 'staff';
  permissions: AdminPermissions;
}): { success: boolean; error?: string; user?: Omit<AdminUser, 'passwordHash'> } {
  const store = getStore();

  const maxLimit = MAX_ADMIN_ACCOUNTS;
  if (store.users.length >= maxLimit) {
    return {
      success: false,
      error: `Maximum admin limit reached (${store.users.length}/${maxLimit}). Only ${maxLimit} admin accounts can be created.`,
    };
  }

  const cleanUsername = userData.username.trim().toLowerCase();
  if (cleanUsername.length < 3) {
    return { success: false, error: 'Username must be at least 3 characters long.' };
  }

  const existing = findUserByUsername(cleanUsername);
  if (existing) {
    return { success: false, error: 'A user with this username already exists.' };
  }

  if (userData.password.length < 6) {
    return { success: false, error: 'Password must be at least 6 characters long.' };
  }

  const newUser: AdminUser = {
    id: `user_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    username: cleanUsername,
    name: userData.name.trim() || cleanUsername,
    passwordHash: bcrypt.hashSync(userData.password, 10),
    role: userData.role,
    permissions: userData.role === 'superadmin'
      ? { enquiries: true, courses: true, trainers: true, blog: true, settings: true, testimonials: true }
      : userData.permissions,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  store.users.push(newUser);
  saveStore(store, 'users');

  const { passwordHash, ...safeUser } = newUser;
  return { success: true, user: safeUser };
}

export function updateAdminUser(
  id: string,
  updates: {
    name?: string;
    role?: 'superadmin' | 'staff';
    permissions?: Partial<AdminPermissions>;
    active?: boolean;
    password?: string;
  }
): { success: boolean; error?: string; user?: Omit<AdminUser, 'passwordHash'> } {
  const store = getStore();
  const user = store.users.find((u) => u.id === id);

  if (!user) {
    return { success: false, error: 'User not found.' };
  }

  const activeSuperAdmins = store.users.filter((u) => u.role === 'superadmin' && u.active);
  const isLastActiveSuperAdmin =
    user.role === 'superadmin' && user.active && activeSuperAdmins.length <= 1;

  if (isLastActiveSuperAdmin && (updates.active === false || updates.role === 'staff')) {
    return { success: false, error: 'Cannot deactivate or demote the last active superadmin account.' };
  }

  if (updates.name !== undefined) user.name = updates.name.trim();
  if (updates.role !== undefined) user.role = updates.role;
  if (updates.active !== undefined) user.active = updates.active;
  if (updates.password !== undefined) {
    const trimmedPassword = updates.password.trim();
    if (trimmedPassword.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters long.' };
    }
    user.passwordHash = bcrypt.hashSync(trimmedPassword, 10);
  }

  if (updates.permissions) {
    if (user.role === 'superadmin') {
      user.permissions = {
        enquiries: true,
        courses: true,
        trainers: true,
        blog: true,
        settings: true,
        testimonials: true,
      };
    } else {
      user.permissions = {
        ...user.permissions,
        ...updates.permissions,
      };
    }
  }

  user.updatedAt = new Date().toISOString();
  saveStore(store, 'users');

  const { passwordHash, ...safeUser } = user;
  return { success: true, user: safeUser };
}

export function deleteAdminUser(id: string): { success: boolean; error?: string } {
  const store = getStore();
  const userIndex = store.users.findIndex((u) => u.id === id);

  if (userIndex === -1) {
    return { success: false, error: 'User not found.' };
  }

  const user = store.users[userIndex];
  const activeSuperAdmins = store.users.filter((u) => u.role === 'superadmin' && u.active);
  if (user.role === 'superadmin' && (!user.active || activeSuperAdmins.length <= 1)) {
    const remainingSuperAdmins = store.users.filter((u) => u.id !== id && u.role === 'superadmin' && u.active);
    if (remainingSuperAdmins.length === 0) {
      return { success: false, error: 'The last active superadmin account cannot be deleted.' };
    }
  }

  store.users.splice(userIndex, 1);
  saveStore(store, 'users');
  return { success: true };
}

// --- SETTINGS OPERATIONS ---
export function getAcademySettings(): AcademySettings {
  const settings = getStore().settings || ({} as Partial<AcademySettings>);
  const phone1 = settings.phone1 || '074 0224 355';
  const phone2 = settings.phone2 || '076 744 5019';
  return {
    ...settings,
    maxAdmins: MAX_ADMIN_ACCOUNTS,
    academyName: settings.academyName || 'RK International Language Academy',
    tagline: settings.tagline || 'The Way of Success - IELTS & English Academy',
    phone1,
    phone2,
    phone: settings.phone || `${phone1} / ${phone2}`,
    whatsapp: settings.whatsapp || '94740224355',
    email: settings.email || 'rkacademykili@gmail.com',
    address: settings.address || 'A-9 Road, Near Theresamma Kovil, Kilinochchi',
    officeHours: settings.officeHours || 'Monday – Saturday: 8:30 AM – 6:00 PM',
    announcement: settings.announcement || '',
    logoUrl: settings.logoUrl || R2_MEDIA.brand.logo,
    watermarkUrl: settings.watermarkUrl || R2_MEDIA.brand.watermark,
    heroClassroomUrl: settings.heroClassroomUrl || R2_MEDIA.brand.heroClassroom,
    campusImageUrl: settings.campusImageUrl || R2_MEDIA.brand.campusWorkshop,
  };
}

export function updateAcademySettings(updates: Partial<AcademySettings>): AcademySettings {
  const store = getStore();
  const allowedKeys: (keyof AcademySettings)[] = [
    'academyName',
    'tagline',
    'phone',
    'phone1',
    'phone2',
    'whatsapp',
    'email',
    'address',
    'officeHours',
    'announcement',
    'logoUrl',
    'watermarkUrl',
    'heroClassroomUrl',
    'campusImageUrl',
  ];
  const sanitized: Partial<AcademySettings> = {};
  for (const key of allowedKeys) {
    const val = updates[key];
    if (typeof val === 'string') {
      (sanitized as Record<string, string>)[key] = val.trim();
    }
  }
  const p1 = sanitized.phone1 || store.settings.phone1 || '074 0224 355';
  const p2 = sanitized.phone2 || store.settings.phone2 || '076 744 5019';

  store.settings = {
    ...store.settings,
    ...sanitized,
    maxAdmins: MAX_ADMIN_ACCOUNTS,
    phone1: p1,
    phone2: p2,
    phone: sanitized.phone || `${p1} / ${p2}`,
  };
  saveStore(store, 'settings');
  return store.settings;
}

// --- ENQUIRIES OPERATIONS ---
export function formatRegistrationNumber(year: number, seq: number): string {
  return `RK-${year}-${String(seq).padStart(4, '0')}`;
}

export function isValidSequentialRegNo(regNo?: string): boolean {
  return Boolean(regNo && /^RK-\d{4}-\d{4,}$/.test(regNo.trim()));
}

function computeNextRegistrationSeq(store: StoreData, year: number): number {
  const currentSeq =
    typeof store.settings.lastRegistrationSeq === 'number' &&
    Number.isFinite(store.settings.lastRegistrationSeq) &&
    store.settings.lastRegistrationSeq >= 0
      ? Math.floor(store.settings.lastRegistrationSeq)
      : 0;

  const existingRegNos = new Set(
    (store.enquiries || []).map((e) => e.regNo).filter((v): v is string => Boolean(v))
  );

  let nextSeq = currentSeq + 1;
  while (existingRegNos.has(formatRegistrationNumber(year, nextSeq))) {
    nextSeq += 1;
  }
  return nextSeq;
}

export function previewNextRegistrationNumber(): string {
  const store = getStore();
  const year = new Date().getFullYear();
  const nextSeq = computeNextRegistrationSeq(store, year);
  return formatRegistrationNumber(year, nextSeq);
}

export function allocateNextRegistrationNumber(): string {
  const store = getStore();
  const year = new Date().getFullYear();
  const nextSeq = computeNextRegistrationSeq(store, year);
  store.settings.lastRegistrationSeq = nextSeq;
  saveStore(store, 'settings');
  return formatRegistrationNumber(year, nextSeq);
}

// Reconcile pre-fix legacy/UUID regNos on existing records:
// - One-time repair compacts any gapped numbers (e.g. 0001, 0013, 0014 -> 0001, 0002, 0003) and resets lastRegistrationSeq.
// - Enrolled records with invalid/UUID regNos receive the next sequential RK-YYYY-0001 number.
// - Non-enrolled records have premature regNos cleared until marked as "enrolled".
export function normalizeLegacyRegistrationNumbers(): boolean {
  const store = getStore();
  let enquiriesChanged = false;
  let settingsChanged = false;

  if (!store.settings.registrationSeqRepaired) {
    const enrolled = store.enquiries.filter((e) => e.status === 'enrolled');
    const parseSeq = (regNo?: string) => {
      const m = regNo?.match(/^RK-\d{4}-(\d+)$/);
      return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
    };

    // Preserve existing assignment order (e.g. 0001 first, then 0013, 0014) then fallback to createdAt
    enrolled.sort((a, b) => {
      const diff = parseSeq(a.regNo) - parseSeq(b.regNo);
      if (diff !== 0) return diff;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    let seq = 0;
    for (const enq of enrolled) {
      seq += 1;
      const yearMatch = enq.regNo?.match(/^RK-(\d{4})-/);
      const year = yearMatch ? Number(yearMatch[1]) : new Date(enq.createdAt).getFullYear();
      const targetRegNo = formatRegistrationNumber(year, seq);
      if (enq.regNo !== targetRegNo) {
        enq.regNo = targetRegNo;
        enquiriesChanged = true;
      }
    }

    for (const enq of store.enquiries) {
      if (enq.status !== 'enrolled' && enq.regNo) {
        delete enq.regNo;
        enquiriesChanged = true;
      }
    }

    store.settings.lastRegistrationSeq = seq;
    store.settings.registrationSeqRepaired = true;
    settingsChanged = true;
  } else {
    const chronological = [...store.enquiries].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    for (const enq of chronological) {
      if (enq.status === 'enrolled') {
        if (!isValidSequentialRegNo(enq.regNo)) {
          enq.regNo = allocateNextRegistrationNumber();
          enquiriesChanged = true;
        }
      } else if (enq.regNo) {
        delete enq.regNo;
        enquiriesChanged = true;
      }
    }
  }

  if (settingsChanged) {
    saveStore(store, 'settings');
  }
  if (enquiriesChanged) {
    saveStore(store, 'enquiries');
  }
  return settingsChanged || enquiriesChanged;
}

export function getAllEnquiries(): InquiryItem[] {
  const store = getStore();
  return [...store.enquiries].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function findRecentDuplicateRegistration(params: {
  email: string;
  phone: string;
  coursePreference: string;
  windowMs?: number;
}): InquiryItem | undefined {
  const store = getStore();
  const windowMs = params.windowMs ?? 120_000;
  const now = Date.now();
  const normEmail = params.email.trim().toLowerCase();
  const normPhone = params.phone.replace(/\D/g, '');
  const normCourse = params.coursePreference.trim().toLowerCase();

  return (store.enquiries || []).find((e) => {
    if (e.type !== 'register') return false;
    const age = now - new Date(e.createdAt).getTime();
    if (!Number.isFinite(age) || age < 0 || age > windowMs) return false;
    return (
      (e.email || '').trim().toLowerCase() === normEmail &&
      (e.phone || '').replace(/\D/g, '') === normPhone &&
      (e.coursePreference || '').trim().toLowerCase() === normCourse
    );
  });
}

export function addEnquiry(item: Omit<InquiryItem, 'id' | 'createdAt' | 'notes' | 'status'>): InquiryItem {
  const store = getStore();
  const newEnquiry: InquiryItem = {
    ...item,
    id: `enq_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    status: 'new',
    notes: [],
    createdAt: new Date().toISOString(),
  };

  store.enquiries.unshift(newEnquiry);
  saveStore(store, 'enquiries');
  return newEnquiry;
}

export function updateEnquiryStatus(
  id: string,
  status: InquiryItem['status'],
  newNote?: { text: string; author: string }
): { success: boolean; enquiry?: InquiryItem } {
  const store = getStore();
  const enq = store.enquiries.find((e) => e.id === id);
  if (!enq) return { success: false };

  enq.status = status;

  // Assign official sequential Registration No ONLY when admin marks the student as Enrolled
  // Also replace any legacy non-sequential/UUID regNo (e.g. RK-2026-D805...)
  if (status === 'enrolled' && !isValidSequentialRegNo(enq.regNo)) {
    enq.regNo = allocateNextRegistrationNumber();
  }

  if (newNote && newNote.text.trim()) {
    enq.notes.push({
      id: `note_${Date.now()}`,
      text: newNote.text.trim(),
      author: newNote.author,
      createdAt: new Date().toISOString(),
    });
  }

  saveStore(store, 'enquiries');
  return { success: true, enquiry: enq };
}

export function updateEnquiryFull(
  id: string,
  updates: Partial<InquiryItem>,
  newNote?: { text: string; author: string }
): { success: boolean; enquiry?: InquiryItem } {
  const store = getStore();
  const enq = store.enquiries.find((e) => e.id === id);
  if (!enq) return { success: false };

  Object.assign(enq, updates);

  if (enq.status === 'enrolled' && !isValidSequentialRegNo(enq.regNo)) {
    enq.regNo = allocateNextRegistrationNumber();
  }

  if (newNote && newNote.text.trim()) {
    enq.notes.push({
      id: `note_${Date.now()}`,
      text: newNote.text.trim(),
      author: newNote.author,
      createdAt: new Date().toISOString(),
    });
  }

  saveStore(store, 'enquiries');
  return { success: true, enquiry: enq };
}

export function deleteEnquiry(id: string): boolean {
  const store = getStore();
  const index = store.enquiries.findIndex((e) => e.id === id);
  if (index === -1) return false;
  store.enquiries.splice(index, 1);
  saveStore(store, 'enquiries');
  return true;
}

// --- COURSES OPERATIONS ---
export function getAllCourses(): AdminCourse[] {
  return (getStore().courses || []).map((course) => course.image ? { ...course, image: resolveAcademyImage(course.image) } : course);
}

export function getCourseById(id: string): AdminCourse | undefined {
  return (getStore().courses || []).find((c) => c.id === id || c.slug === id);
}

export function getLiveCourseBySlug(slug: string): CourseDetail | undefined {
  const store = getStore();
  const normalized = (slug || '').trim().toLowerCase();

  let matchedSlug = normalized;
  if (normalized === 'pte' || normalized === 'pte-academic-exam-preparation' || normalized === 'pte-core' || normalized === 'pte-general') {
    matchedSlug = 'pte-academic';
  } else if (normalized === 'it' || normalized === 'diploma-it') {
    matchedSlug = 'diploma-in-it';
  } else if (normalized === 'sinhala' || normalized === 'diploma-sinhala') {
    matchedSlug = 'diploma-in-sinhala';
  }

  const storedCourse = (store.courses || []).find(
    (c) => c.slug.toLowerCase() === matchedSlug || c.id === matchedSlug
  );
  const baseCourse = ACADEMY_COURSES.find(
    (c) => c.slug.toLowerCase() === matchedSlug || c.id === matchedSlug
  );

  if (!storedCourse || storedCourse.active === false) return undefined;

  const base = baseCourse || ({} as Partial<CourseDetail>);
  const stored = storedCourse || ({} as Partial<AdminCourse>);

  return {
    ...base,
    id: stored.id || base.id || matchedSlug,
    slug: stored.slug || base.slug || matchedSlug,
    title: stored.title || base.title || '',
    shortTitle: stored.shortTitle || base.shortTitle || stored.title || base.title || '',
    tag: stored.tag ?? base.tag ?? '',
    category: (stored.category || base.category || 'English & Exams') as CourseDetail['category'],
    image: resolveAcademyImage(stored.image || base.image || R2_MEDIA.courses.ieltsUkvi),
    badgeBg: base.badgeBg || 'bg-sky-50 text-[#0A3663] border border-sky-200',
    accentColor: base.accentColor || 'border-[#0098DA]',
    popular: base.popular ?? false,
    featured: base.featured ?? false,
    duration: stored.duration || base.duration || '8 Weeks',
    modes: stored.modes || base.modes || 'In-Person & Live Online',
    campus: stored.campus || 'A-9 Road, Kilinochchi',
    admissionsStatus: stored.admissionsStatus || 'Now Enrolling',
    targetAudience: stored.targetAudience || base.targetAudience || '',
    description: stored.description || base.description || '',
    longDescription: stored.longDescription || base.longDescription || stored.description || base.description || '',
    curriculumHighlights: stored.curriculumHighlights && stored.curriculumHighlights.length > 0
      ? stored.curriculumHighlights
      : (base.curriculumHighlights || []),
    modules: ((stored.modules && stored.modules.length > 0 ? stored.modules : base.modules || []) as Array<Partial<CourseModuleItem> & { num?: string; desc?: string; points?: string[] }>).map((m, idx) => ({
      number: m.number || m.num || `Module ${idx + 1}`,
      title: m.title || '',
      description: m.description || m.desc || '',
      topics: m.topics || m.points || [],
      durationHours: m.durationHours,
    })),
    keyComponents: base.keyComponents,
    optionalModules: base.optionalModules,
    examFormat: base.examFormat,
    tipsForSuccess: base.tipsForSuccess,
    active: stored.active ?? true,
    feeLKR: stored.feeLKR,
  } as CourseDetail;
}

export function createCourse(data: Omit<AdminCourse, 'id' | 'updatedAt'>): AdminCourse {
  const store = getStore();
  if (!store.courses) store.courses = [];

  const slug = data.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || `course-${Date.now()}`;
  if (store.courses.some((c) => c.slug.toLowerCase() === slug)) {
    throw new Error('A course with this slug already exists.');
  }
  const newCourse: AdminCourse = {
    ...data,
    id: `course_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    slug,
    updatedAt: new Date().toISOString(),
  };

  store.courses.unshift(newCourse);
  saveStore(store, 'courses');
  return newCourse;
}

export function updateCourse(id: string, updates: Partial<AdminCourse>): AdminCourse | null {
  const store = getStore();
  if (!store.courses) store.courses = [];

  const index = store.courses.findIndex((c) => c.id === id || c.slug === id);
  if (index === -1) return null;

  const existing = store.courses[index];
  const nextSlug =
    typeof updates.slug === 'string' && updates.slug.trim()
      ? updates.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
      : existing.slug;

  if (
    nextSlug !== existing.slug &&
    store.courses.some((c, i) => i !== index && c.slug.toLowerCase() === nextSlug)
  ) {
    throw new Error('A course with this slug already exists.');
  }

  store.courses[index] = {
    ...existing,
    ...updates,
    id: existing.id,
    slug: nextSlug,
    updatedAt: new Date().toISOString(),
  };

  saveStore(store, 'courses');
  return store.courses[index];
}

export function deleteCourse(id: string): boolean {
  const store = getStore();
  if (!store.courses) return false;

  const index = store.courses.findIndex((c) => c.id === id || c.slug === id);
  if (index === -1) return false;

  store.courses.splice(index, 1);
  saveStore(store, 'courses');
  return true;
}

// --- TRAINERS OPERATIONS ---
export function getAllTrainers(): AdminTrainer[] {
  return getStore().trainers || [];
}

export function getTrainerById(id: string): AdminTrainer | undefined {
  return (getStore().trainers || []).find((t) => t.id === id);
}

export function createTrainer(data: Omit<AdminTrainer, 'id' | 'updatedAt'>): AdminTrainer {
  const store = getStore();
  if (!store.trainers) store.trainers = [];

  const newTrainer: AdminTrainer = {
    ...data,
    id: `trainer_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    updatedAt: new Date().toISOString(),
  };

  store.trainers.push(newTrainer);
  saveStore(store, 'trainers');
  return newTrainer;
}

export function updateTrainer(id: string, updates: Partial<AdminTrainer>): AdminTrainer | null {
  const store = getStore();
  if (!store.trainers) store.trainers = [];

  const index = store.trainers.findIndex((t) => t.id === id);
  if (index === -1) return null;

  store.trainers[index] = {
    ...store.trainers[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  saveStore(store, 'trainers');
  return store.trainers[index];
}

export function deleteTrainer(id: string): boolean {
  const store = getStore();
  if (!store.trainers) return false;

  const index = store.trainers.findIndex((t) => t.id === id);
  if (index === -1) return false;

  store.trainers.splice(index, 1);
  saveStore(store, 'trainers');
  return true;
}

// --- BLOGS OPERATIONS ---
export function getAllBlogs(): AdminBlog[] {
  return (getStore().blogs || []).map((blog) => blog.image ? { ...blog, image: resolveAcademyImage(blog.image) } : blog);
}

export function getBlogBySlug(slug: string): AdminBlog | undefined {
  return getAllBlogs().find((b) => b.slug === slug);
}

export function createBlog(data: Omit<AdminBlog, 'updatedAt'>): AdminBlog {
  const store = getStore();
  if (!store.blogs) store.blogs = [];

  const slug = data.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || `post-${Date.now()}`;
  if (store.blogs.some((b) => b.slug.toLowerCase() === slug)) {
    throw new Error('An article with this slug already exists.');
  }
  const newBlog: AdminBlog = {
    ...data,
    slug,
    updatedAt: new Date().toISOString(),
  };

  store.blogs.unshift(newBlog);
  saveStore(store, 'blogs');
  return newBlog;
}

export function updateBlog(slug: string, updates: Partial<AdminBlog>): AdminBlog | null {
  const store = getStore();
  if (!store.blogs) store.blogs = [];

  const index = store.blogs.findIndex((b) => b.slug === slug);
  if (index === -1) return null;

  const existing = store.blogs[index];
  store.blogs[index] = {
    ...existing,
    ...updates,
    slug: existing.slug,
    updatedAt: new Date().toISOString(),
  };

  saveStore(store, 'blogs');
  return store.blogs[index];
}

export function deleteBlog(slug: string): boolean {
  const store = getStore();
  if (!store.blogs) return false;

  const index = store.blogs.findIndex((b) => b.slug === slug);
  if (index === -1) return false;

  store.blogs.splice(index, 1);
  saveStore(store, 'blogs');
  return true;
}


// -------------------------------------------------------------
// Exam Results & Scorecards CRUD
// -------------------------------------------------------------
export function getExamResults(): ExamResultItem[] {
  const store = getStore();
  return (store.examResults || []).map((item) => item.avatar ? { ...item, avatar: resolveAcademyImage(item.avatar) } : item);
}

export function addExamResult(data: Omit<ExamResultItem, 'id'>): ExamResultItem {
  const store = getStore();
  if (!store.examResults) store.examResults = [];

  const newItem: ExamResultItem = {
    ...data,
    id: `res-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
  };

  store.examResults.unshift(newItem);
  saveStore(store, 'examResults');
  return newItem;
}

export function updateExamResult(id: string, updates: Partial<ExamResultItem>): ExamResultItem | null {
  const store = getStore();
  if (!store.examResults) store.examResults = [];

  const index = store.examResults.findIndex((r) => r.id === id);
  if (index === -1) return null;

  store.examResults[index] = {
    ...store.examResults[index],
    ...updates,
  };

  saveStore(store, 'examResults');
  return store.examResults[index];
}

export function deleteExamResult(id: string): boolean {
  const store = getStore();
  if (!store.examResults) return false;

  const index = store.examResults.findIndex((r) => r.id === id);
  if (index === -1) return false;

  store.examResults.splice(index, 1);
  saveStore(store, 'examResults');
  return true;
}

// -------------------------------------------------------------
// Academy Events CRUD
// -------------------------------------------------------------
export function getAcademyEvents(): AcademyEventItem[] {
  const store = getStore();
  return store.events || [];
}

export function addAcademyEvent(data: Omit<AcademyEventItem, 'id'>): AcademyEventItem {
  const store = getStore();
  if (!store.events) store.events = [];

  const newItem: AcademyEventItem = {
    ...data,
    id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
  };

  store.events.unshift(newItem);
  saveStore(store, 'events');
  return newItem;
}

export function updateAcademyEvent(id: string, updates: Partial<AcademyEventItem>): AcademyEventItem | null {
  const store = getStore();
  if (!store.events) store.events = [];

  const index = store.events.findIndex((e) => e.id === id);
  if (index === -1) return null;

  store.events[index] = {
    ...store.events[index],
    ...updates,
  };

  saveStore(store, 'events');
  return store.events[index];
}

export function deleteAcademyEvent(id: string): boolean {
  const store = getStore();
  if (!store.events) return false;

  const index = store.events.findIndex((e) => e.id === id);
  if (index === -1) return false;

  store.events.splice(index, 1);
  saveStore(store, 'events');
  return true;
}

// -------------------------------------------------------------
// Student Stories CRUD
// -------------------------------------------------------------
export function getStudentStories(): StudentStoryItem[] {
  const store = getStore();
  return (store.stories || []).map((item) => item.avatar ? { ...item, avatar: resolveAcademyImage(item.avatar) } : item);
}

export function addStudentStory(data: Omit<StudentStoryItem, 'id'>): StudentStoryItem {
  const store = getStore();
  if (!store.stories) store.stories = [];

  const newItem: StudentStoryItem = {
    ...data,
    id: `sty-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
  };

  store.stories.unshift(newItem);
  saveStore(store, 'stories');
  return newItem;
}

export function updateStudentStory(id: string, updates: Partial<StudentStoryItem>): StudentStoryItem | null {
  const store = getStore();
  if (!store.stories) return null;

  const index = store.stories.findIndex((s) => s.id === id);
  if (index === -1) return null;

  store.stories[index] = {
    ...store.stories[index],
    ...updates,
  };

  saveStore(store, 'stories');
  return store.stories[index];
}

export function deleteStudentStory(id: string): boolean {
  const store = getStore();
  if (!store.stories) return false;

  const index = store.stories.findIndex((s) => s.id === id);
  if (index === -1) return false;

  store.stories.splice(index, 1);
  saveStore(store, 'stories');
  return true;
}

// -------------------------------------------------------------
// Admin Notifications Helpers
// -------------------------------------------------------------
const MAX_NOTIFICATIONS = 100;

export function addNotification(
  input: Omit<AdminNotification, 'id' | 'readBy' | 'createdAt'>
): AdminNotification {
  const store = getStore();
  if (!Array.isArray(store.notifications)) {
    store.notifications = [];
  }

  const notification: AdminNotification = {
    ...input,
    id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    readBy: [],
    createdAt: new Date().toISOString(),
  };

  store.notifications.unshift(notification);
  if (store.notifications.length > MAX_NOTIFICATIONS) {
    store.notifications = store.notifications.slice(0, MAX_NOTIFICATIONS);
  }

  saveStore(store, 'notifications');
  return notification;
}

export function notifyEnrollment(details: {
  studentName: string;
  course: string;
  regNo?: string;
  mode?: string;
  isRegistration?: boolean;
}): AdminNotification {
  const isReg = Boolean(details.isRegistration);
  const title = isReg ? 'New Student Enrollment' : 'New Student Inquiry';
  const regPart = details.regNo ? ` (${details.regNo})` : '';
  const modePart = details.mode ? ` · ${details.mode}` : '';
  const message = `${details.studentName}${regPart} submitted for ${details.course}${modePart}`;

  return addNotification({
    type: 'enrollment',
    audience: 'all_admins',
    title,
    message,
    href: '/admin/enquiries',
    module: 'Enrollment',
  });
}

export function notifySuperAdminsOfAdminChange(
  actor: Pick<AdminUser, 'id' | 'username' | 'name' | 'role'>,
  details: { title: string; message: string; href: string; module: string }
): AdminNotification {
  return addNotification({
    type: 'admin_change',
    audience: 'superadmin_only',
    title: details.title,
    message: details.message,
    href: details.href,
    actorId: actor.id,
    actorName: actor.name,
    actorUsername: actor.username,
    module: details.module,
  });
}

export function getNotificationsForUser(
  user: Pick<AdminUser, 'id' | 'role'>
): (AdminNotification & { isRead: boolean })[] {
  const store = getStore();
  const list = Array.isArray(store.notifications) ? store.notifications : [];

  return list
    .filter((n: AdminNotification) => {
      if (n.audience === 'all_admins') return true;
      if (n.audience === 'superadmin_only') {
        return user.role === 'superadmin' && n.actorId !== user.id;
      }
      return false;
    })
    .map((n: AdminNotification) => ({
      ...n,
      isRead: Array.isArray(n.readBy) && n.readBy.includes(user.id),
    }))
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

export function markNotificationsRead(
  user: Pick<AdminUser, 'id' | 'role'>,
  notificationId?: string
): number {
  const store = getStore();
  if (!Array.isArray(store.notifications)) {
    store.notifications = [];
  }

  let changed = false;
  for (const n of store.notifications) {
    const isVisible =
      n.audience === 'all_admins' ||
      (n.audience === 'superadmin_only' && user.role === 'superadmin' && n.actorId !== user.id);

    if (!isVisible) continue;
    if (notificationId && n.id !== notificationId) continue;

    if (!Array.isArray(n.readBy)) {
      n.readBy = [];
    }
    if (!n.readBy.includes(user.id)) {
      n.readBy.push(user.id);
      changed = true;
    }
  }

  if (changed) {
    saveStore(store, 'notifications');
  }

  return getNotificationsForUser(user).filter((n) => !n.isRead).length;
}
