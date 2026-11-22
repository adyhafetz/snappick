import { NextResponse } from 'next/server';
import { denyIfNotAdmin } from './guard';

/** Runs a handler and turns any error into a JSON message the page can show. */
export async function respond<T>(fn: () => T | Promise<T>, status = 500) {
  const deny = await denyIfNotAdmin();
  if (deny) return deny;
  try {
    return NextResponse.json(await fn());
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status });
  }
}
