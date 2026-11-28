import { NextResponse, type NextRequest } from 'next/server';
import { driveConfig, finishConnect } from '@/lib/drive/server';
import { denyIfNotAdmin } from '@/lib/lab/server/guard';

export const dynamic = 'force-dynamic';

/** Where Google sends the admin back. Saves the connection, then returns to the Photos page. */
export async function GET(request: NextRequest) {
  const deny = await denyIfNotAdmin();
  if (deny) return deny;
  const config = driveConfig();
  if (!config) return NextResponse.json({ error: 'Google Drive is not set up on this admin.' }, { status: 400 });
  const q = request.nextUrl.searchParams;
  const state = q.get('state');
  let message = '';
  if (q.get('error')) message = 'The Google connection was cancelled.';
  else if (!state || state !== request.cookies.get('drive_state')?.value) message = 'That connection link is no longer valid. Press Connect Google Drive again.';
  else {
    try {
      await finishConnect(q.get('code') ?? '');
    } catch (e) {
      message = e instanceof Error ? e.message : 'The Google connection failed.';
    }
  }
  // The configured address, not the request's: behind the tunnel the server sees an internal one.
  const back = new URL('/data', config.site);
  back.searchParams.set('drive', message ? 'error' : 'connected');
  if (message) back.searchParams.set('message', message);
  const res = NextResponse.redirect(back);
  res.cookies.set('drive_state', '', { maxAge: 0, path: '/api/drive' });
  return res;
}
