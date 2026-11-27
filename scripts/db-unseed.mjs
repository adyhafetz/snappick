#!/usr/bin/env node
// Removes what scripts/db-seed.mjs added to the LINKED REMOTE project: the accounts marked as seeded, everything that
// belongs to them, and their photos in storage. Other accounts and their data stay, with these exceptions: a pickup
// between a seeded requester and a real collector is removed with the requester, and a real request claimed by a seeded
// collector goes back to the map.
//
//   node scripts/db-unseed.mjs --yes        (or: cd apps/mobile && npm run db:unseed -- --yes)
//
// The order matters: pickups first (that unlocks the proof photos), then the photos (while the accounts can still sign
// in), then the accounts. If it stops half way, run it again.
import { IS_SEEDED, runSql, selectRows, signIn } from './lib/seed.mjs';

if (!process.argv.includes('--yes')) {
  console.error('db:unseed deletes the seeded accounts and their data on the linked REMOTE Supabase project.\nRun it again with --yes to continue:  npm run db:unseed -- --yes');
  process.exit(1);
}

const seeded = `(select id from auth.users where ${IS_SEEDED})`;

try {
  const [{ accounts }] = selectRows(`select count(*)::int as accounts from auth.users where ${IS_SEEDED}`);
  if (!accounts) {
    console.log('No seeded accounts: nothing to remove.');
    process.exit(0);
  }

  console.log(`Removing ${accounts} seeded accounts.\n== 1. Their pickups`);
  runSql(`begin;
update public.pickup_requests_public set status = 'pending', collector_id = null, claimed_at = null
 where collector_id in ${seeded} and requester_id not in ${seeded} and status in ('accepted', 'in_progress');
delete from public.pickup_requests_public where requester_id in ${seeded};
commit;`);

  console.log('== 2. Their photos');
  const files = selectRows(`select u.email, o.bucket_id as bucket, o.name
    from storage.objects o join auth.users u on u.id::text = split_part(o.name, '/', 1)
   where o.bucket_id in ('scans', 'proofs') and u.${IS_SEEDED}`);
  let removed = 0;
  for (const email of new Set(files.map((f) => f.email))) {
    const { client } = await signIn(email);
    for (const bucket of ['scans', 'proofs']) {
      const names = files.filter((f) => f.email === email && f.bucket === bucket).map((f) => f.name);
      for (let i = 0; i < names.length; i += 100) {
        const { data, error } = await client.storage.from(bucket).remove(names.slice(i, i + 100));
        if (error) throw new Error(`Removing photos of ${email}: ${error.message}`);
        removed += data.length;
      }
    }
  }
  console.log(`${removed} of ${files.length} photos removed.`);
  if (removed < files.length) console.log('The rest are proofs of pickups still waiting for a real requester; remove them in the Supabase dashboard.');

  console.log('== 3. The accounts');
  runSql(`begin;
delete from auth.users where ${IS_SEEDED};
-- Ratings given by seeded requesters are gone: recompute the averages.
select public.refresh_collector_rating(id) from public.profiles where not is_admin; -- the guard trigger blocks admin rows
commit;`);
  runSql('select public.refresh_public_stats();');
  console.log('Done.');
} catch (error) {
  console.error('\nFailed:', error.message);
  process.exit(1);
}
