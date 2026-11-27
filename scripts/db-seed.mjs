#!/usr/bin/env node
// Fills the LINKED REMOTE project with sample data, to demonstrate the app, the dashboard and the admin:
//
//   1. seed/community.sql        120 residents and 16 collectors with six months of scans and finished pickups
//   2. seed/accounts.sql         aisyah.rahman@ and weijie.lim@example.com with a pickup in every state, open map pins
//   3. proof photos              uploaded for the pickups that have one
//   4. seed-training-data.mjs    scans with real dataset photos, boxes and corrections, for the admin Photos and Review
//
//   node scripts/db-seed.mjs --yes                 (or: cd apps/mobile && npm run db:seed -- --yes)
//   node scripts/db-seed.mjs --yes --no-photos     database rows only: no proof photos and no training scans
//   node scripts/db-seed.mjs --yes --photos-only   steps 3 and 4 again, if one of them failed
//
// It adds accounts and does not change or delete existing ones. Steps 1 and 2 are one transaction and refuse to run
// twice; scripts/db-unseed.mjs removes everything again. Every seeded account has the same simple password (see
// lib/seed.mjs), so remove the data when you no longer need it.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { appPhoto, FEATURED, IS_SEEDED, root, runSql, SEED_PASSWORD, seedSql, selectRows, signIn } from './lib/seed.mjs';

const has = (flag) => process.argv.includes(flag);
if (!has('--yes')) {
  console.error(
    'db:seed adds about 136 sample accounts and their activity to the linked REMOTE Supabase project.\n' +
      'They share one simple password. Run it again with --yes to continue:  npm run db:seed -- --yes',
  );
  process.exit(1);
}

/** Close-up packaging photos from a public dataset already on this computer, used as proof photos. */
function samplePhotos() {
  const dir = path.join(root, 'ml/data/public/bower-waste/images');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort().map((f) => path.join(dir, f)) : [];
}

async function uploadProofs() {
  const photos = samplePhotos();
  if (!photos.length) throw new Error('No photos under ml/data/public/bower-waste. Download the dataset, or use --no-photos.');
  let n = 0;
  for (const email of FEATURED) {
    const { client, id } = await signIn(email);
    const { data, error } = await client.from('pickup_proofs').select('storage_path').eq('uploaded_by', id);
    if (error) throw new Error(`Reading the proofs of ${email}: ${error.message}`);
    for (const { storage_path } of data) {
      const upload = await client.storage.from('proofs').upload(storage_path, await appPhoto(photos[n % photos.length]), { contentType: 'image/jpeg' });
      if (upload.error && !/exists|duplicate/i.test(upload.error.message)) throw new Error(`Uploading a proof photo: ${upload.error.message}`);
      n++;
    }
  }
  console.log(`${n} proof photos in place.`);
}

try {
  if (!has('--photos-only')) {
    console.log('\n== 1-2. Accounts and activity');
    runSql(seedSql());
  }
  if (!has('--no-photos')) {
    console.log('\n== 3. Proof photos');
    await uploadProofs();
    console.log('\n== 4. Training scans with real photos');
    execFileSync(process.execPath, [path.join(root, 'scripts/seed-training-data.mjs')], { cwd: root, stdio: 'inherit' });
    runSql(fs.readFileSync(path.join(root, 'scripts/seed/training_status.sql'), 'utf8'));
  }
  runSql('select public.refresh_public_stats();');
  console.log('\n== Summary of the seeded data');
  console.table(
    selectRows(`with s as (select id from auth.users where ${IS_SEEDED})
      select (select count(*) from s) as accounts,
             (select count(*) from public.scans where user_id in (select id from s)) as scans,
             (select count(*) from public.pickup_requests_public where requester_id in (select id from s)) as pickups,
             (select count(*) from public.pickup_requests_public where requester_id in (select id from s) and status = 'pending') as open_pins`),
  );
  console.log(`\nSign in to the app as ${FEATURED.join(' or ')}, password ${SEED_PASSWORD}.\nRemove the data again with:  npm run db:unseed -- --yes`);
} catch (error) {
  console.error('\nFailed:', error.message);
  process.exit(1);
}
