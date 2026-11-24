#!/usr/bin/env node
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const sqlFile = path.resolve(__dirname, 'clean_database.sql');

// Destructive: deletes scans, pickups, proofs, ratings and disputes on the LINKED REMOTE Supabase project.
// Fails closed: it runs only with an explicit --yes (AGENTS.md rule 7: confirm with the user before anything destructive on the remote).
if (!process.argv.includes('--yes')) {
  let ref = '';
  try {
    ref = fs.readFileSync(path.resolve(rootDir, 'supabase', '.temp', 'project-ref'), 'utf-8').trim();
  } catch {
    /* not linked here or unreadable */
  }
  console.error(
    `Refusing to run: db:clean deletes scans, pickups, proofs, ratings and disputes on the linked REMOTE Supabase project${ref ? ` (${ref})` : ''}.\n` +
      'AGENTS.md rule 7: confirm with the user before running anything destructive on the remote project.\n' +
      'Once confirmed, run it again with --yes:  npm run db:clean -- --yes',
  );
  process.exit(1);
}

console.log('🧹 Cleaning SnapPick database (preserving users & profiles)...');

try {
  const result = execSync(`supabase db query --linked -f "${sqlFile}"`, {
    cwd: rootDir,
    encoding: 'utf-8',
    stdio: 'pipe',
  });
  console.log(result);
  console.log('✅ Database cleaned successfully! All transactional & scan data cleared.');
} catch (error) {
  console.error('❌ Failed to clean database:', error.message);
  if (error.stdout) console.error(error.stdout.toString());
  if (error.stderr) console.error(error.stderr.toString());
  process.exit(1);
}

