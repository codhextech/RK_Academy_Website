import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { AdminPermissions, AdminUser, findUserById, syncFromMongoDBIfNeeded } from './store';

export const COOKIE_NAME = 'rk_admin_token';

// Secret key for JWT signing
function signingKey() {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error('NEXTAUTH_SECRET must contain at least 32 characters.');
  return new TextEncoder().encode(secret);
}

export interface JWTPayload {
  userId: string;
  username: string;
  name: string;
  role: 'superadmin' | 'staff';
  permissions: AdminPermissions;
}

// Password verification
export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

// Sign JWT Token
export async function signAdminToken(payload: JWTPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d') // 7 days session
    .sign(signingKey());
}

// Verify JWT Token
export async function verifyAdminToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, signingKey());
    return payload as unknown as JWTPayload;
  } catch {
    return null;
  }
}

// Get authenticated session from Server Components or Route Handlers
export async function getServerSession(): Promise<AdminUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifyAdminToken(token);
    if (!payload?.userId) return null;

    await syncFromMongoDBIfNeeded(true);
    const user = findUserById(payload.userId);
    if (!user || !user.active) return null;

    return user;
  } catch {
    return null;
  }
}

// Get session directly from Request in Route Handlers
export async function getRequestSession(request: NextRequest): Promise<AdminUser | null> {
  try {
    const token = request.cookies.get(COOKIE_NAME)?.value ||
      request.headers.get('Authorization')?.replace('Bearer ', '');

    if (!token) return null;

    const payload = await verifyAdminToken(token);
    if (!payload?.userId) return null;

    await syncFromMongoDBIfNeeded(true);
    const user = findUserById(payload.userId);
    if (!user || !user.active) return null;

    return user;
  } catch {
    return null;
  }
}
