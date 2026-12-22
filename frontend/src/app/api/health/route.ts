import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/server/mongodb';
import { isR2Configured } from '@/lib/server/storage';

export const dynamic = 'force-dynamic';

export async function GET() {
  const hasMongoUri = Boolean(process.env.MONGODB_URI?.trim());
  const isVercel = Boolean(process.env.VERCEL);
  const media = isR2Configured() ? 'r2' : (isVercel ? 'unconfigured' : 'local');

  if (isVercel && !hasMongoUri) {
    return NextResponse.json(
      { ok: false, storage: 'unconfigured', media, error: 'MONGODB_URI is required in production.' },
      { status: 503 }
    );
  }

  if (hasMongoUri) {
    const conn = await connectToDatabase();
    if (!conn || conn.connection.readyState !== 1) {
      return NextResponse.json(
        { ok: false, storage: 'mongodb-unavailable', media },
        { status: 503 }
      );
    }
    return NextResponse.json({ ok: true, storage: 'mongodb', media });
  }

  return NextResponse.json({ ok: true, storage: 'local', media });
}
