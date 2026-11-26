// Deletes scan and proof photos whose retention period is over. Called once a day by the database (cron), never by an app:
// it requires the server-only notify secret.
import { createClient } from 'npm:@supabase/supabase-js@2.117.2';

type Expired = { kind: 'scan' | 'proof'; record_id: string; bucket: string; path: string };

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY');
  const secret = Deno.env.get('NOTIFY_SECRET');
  if (!url || !serviceKey || !secret || !(await sameText(request.headers.get('x-notify-secret') ?? '', secret))) {
    return json({ error: 'Not available.' }, 503);
  }
  try {
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await admin.rpc('list_expired_files', { p_limit: 500 });
    if (error) throw error;
    const rows = (data ?? []) as Expired[];
    const done: Expired[] = [];
    for (const bucket of ['scans', 'proofs']) {
      const mine = rows.filter((row) => row.bucket === bucket);
      for (let i = 0; i < mine.length; i += 100) {
        const group = mine.slice(i, i + 100);
        // A file that is already gone is not an error, so its record is cleared too.
        const removed = await admin.storage.from(bucket).remove(group.map((row) => row.path));
        if (!removed.error) done.push(...group);
      }
    }
    if (done.length) {
      const marked = await admin.rpc('mark_files_purged', {
        p_scan_ids: done.filter((row) => row.kind === 'scan').map((row) => row.record_id),
        p_proof_ids: done.filter((row) => row.kind === 'proof').map((row) => row.record_id),
      });
      if (marked.error) throw marked.error;
    }
    return json({ expired: rows.length, purged: done.length });
  } catch {
    return json({ error: 'The purge did not finish.' }, 500);
  }
});

/** Compares two secrets without revealing, by timing, how much of them matched. */
async function sameText(a: string, b: string): Promise<boolean> {
  const digest = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
