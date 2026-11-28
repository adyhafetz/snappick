import { NextResponse } from 'next/server';
import { connectUrl, driveConfig, newState } from '@/lib/drive/server';
import { denyIfNotAdmin } from '@/lib/lab/server/guard';

export const dynamic = 'force-dynamic';

/** Sends the signed-in admin to Google to allow the Drive connection. */
export async function GET() {
  const deny = await denyIfNotAdmin();
  if (deny) return deny;
  const config = driveConfig();
  if (!config) return NextResponse.json({ error: 'Google Drive is not set up on this admin.' }, { status: 400 });
  const state = newState();
  const res = NextResponse.redirect(connectUrl(state));
  // The same random value must come back from Google, so nobody else can finish a connection in this browser.
  res.cookies.set('drive_state', state, { httpOnly: true, sameSite: 'lax', secure: config.site.startsWith('https:'), maxAge: 600, path: '/api/drive' });
  return res;
}
