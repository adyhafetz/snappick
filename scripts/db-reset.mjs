#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { testPassword } from './lib/test-password.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const cleanScript = path.resolve(__dirname, 'db-clean.mjs');
const seedScript = path.resolve(__dirname, 'db-seed.mjs');

// Destructive on the linked remote project, like db:clean: it needs an explicit --yes.
if (!process.argv.includes('--yes')) {
  console.error('db:reset deletes data on the linked REMOTE Supabase project and seeds it again.\nRun it with --yes to continue:  npm run db:reset -- --yes');
  process.exit(1);
}
testPassword(); // fail now, not between deleting and seeding

console.log('🔄 Resetting SnapPick test data (clean + seed)...\n');

try {
  execSync(`node "${cleanScript}" --yes`, { stdio: 'inherit' });
  console.log('');
  execSync(`node "${seedScript}"`, { stdio: 'inherit' });
  console.log('\n🎉 SnapPick test environment is completely fresh and seeded!');
} catch {
  process.exit(1);
}

