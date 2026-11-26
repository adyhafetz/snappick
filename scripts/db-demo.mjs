#!/usr/bin/env node
// One command that resets the LINKED REMOTE project to "accounts only" and fills it with demo data that shows the app working:
//
//   1. scripts/clean_all_data.sql          keeps the 4 real accounts, districts, rule sets and model v0; deletes everything else
//   2. scripts/seed/community.sql          ~120 residents and 16 collectors, six months of pickups: the public dashboard
//   3. scripts/seed/accounts.sql           test_a and test_b in every pickup state, open pins on the Collect map
//   4. scripts/seed/demo_account.sql       adyhafetz@gmail.com looks lived-in (scans, completed pickups, a pending one)
//   5. scripts/seed-training-data.mjs      consented scans with real photos, boxes and corrections: photos for the admin Photos and Review steps
//   6. refresh of the public dashboard figures and a printed summary
//
//   node scripts/db-demo.mjs --yes        (or: cd apps/mobile && npm run db:demo -- --yes)
//   node scripts/db-demo.mjs --yes --from 4   resumes at step 4 after a failure
//
// It deletes data, so it needs --yes. Storage files (proof photos, scan photos) are not deleted by step 1; the seeded scan
// photos are uploaded again each run under new ids.
import { execFileSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { testPassword, withPasswordSql } from './lib/test-password.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
if (!process.argv.includes('--yes')) {
  console.error('This resets the linked remote Supabase project to accounts only and seeds demo data.\nRun again with --yes to continue.');
  process.exit(1);
}

testPassword(); // fail now, not after the data has been deleted

const fromArg = process.argv.indexOf('--from');
const FROM = fromArg > 0 ? Number(process.argv[fromArg + 1]) : 1; // resume at step N after a failure
const sql = (file, label) => {
  console.log(`\n== ${label}`);
  const out = withPasswordSql(path.resolve(root, file), (ready) =>
    execSync(`npx supabase db query --linked --yes -f "${ready}"`, { cwd: root, encoding: 'utf-8', stdio: 'pipe' }),
  );
  const lines = out.trim().split('\n').slice(-6).join('\n');
  if (lines) console.log(lines);
};
const run = (cmd, args, label) => {
  console.log(`\n== ${label}`);
  execFileSync(cmd, args, { cwd: root, stdio: 'inherit' });
};

try {
  if (FROM <= 1) sql('scripts/clean_all_data.sql', '1/6 Clean: accounts only');
  if (FROM <= 2) sql('scripts/seed/community.sql', '2/6 Community demo data (dashboard)');
  if (FROM <= 3) sql('scripts/seed/accounts.sql', '3/6 Test accounts in every state');
  if (FROM <= 4) sql('scripts/seed/demo_account.sql', '4/6 Demo account');
  if (FROM <= 5) {
    run(process.execPath, ['scripts/seed-training-data.mjs'], '5/6 Training scans with real photos');
    sql('scripts/seed/training_status.sql', '5b/6 Mark training samples as uploaded');
  }
  console.log('\n== 6/6 Summary');
  const q = "select 'users' k, count(*) n from auth.users union all select 'scans', count(*) from public.scans union all select 'scans with photo', count(*) from public.scans where image_path is not null union all select 'pickups', count(*) from public.pickup_requests_public union all select 'open pickups (map pins)', count(*) from public.pickup_requests_public where status = 'pending' union all select 'label edits waiting for review', count(*) from public.label_feedback where feedback_type in ('change_label','remove') and collector_verified_at is null union all select 'detections: ' || app_class, count(*) from public.detections group by app_class order by 1";
  const out = execSync(`npx supabase db query --linked --read-only "${q}"`, { cwd: root, encoding: 'utf-8', stdio: 'pipe' });
  console.log(out.trim());
  execSync('npx supabase db query --linked --yes "select public.refresh_public_stats()"', { cwd: root, stdio: 'pipe' });
  console.log('\nDone. Sign in as test_a@gmail.com / test_b@gmail.com (password: TEST_USER_PASSWORD) or adyhafetz@gmail.com, and test_admin@gmail.com for the admin app.');
} catch (e) {
  console.error('\nFailed:', e.message);
  if (e.stdout) console.error(String(e.stdout));
  if (e.stderr) console.error(String(e.stderr));
  process.exit(1);
}
