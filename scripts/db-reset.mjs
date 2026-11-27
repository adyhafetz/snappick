#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const cleanScript = path.resolve(__dirname, 'db-clean.mjs');
const seedScript = path.resolve(__dirname, 'db-seed.mjs');
const unseedScript = path.resolve(__dirname, 'db-unseed.mjs');

// Removes the seeded accounts, deletes ALL scans and pickups (of real accounts too), and seeds again.
// Destructive on the linked remote project, like db:clean: it needs an explicit --yes.
if (!process.argv.includes('--yes')) {
  console.error('db:reset deletes all scans and pickups on the linked REMOTE Supabase project and seeds it again.\nRun it with --yes to continue:  npm run db:reset -- --yes');
  process.exit(1);
}

console.log('🔄 Resetting SnapPick sample data (unseed, clean, seed)...\n');

try {
  execSync(`node "${unseedScript}" --yes`, { stdio: 'inherit' });
  execSync(`node "${cleanScript}" --yes`, { stdio: 'inherit' });
  console.log('');
  execSync(`node "${seedScript}" --yes`, { stdio: 'inherit' });
  console.log('\n🎉 SnapPick is clean and seeded again.');
} catch {
  process.exit(1);
}

