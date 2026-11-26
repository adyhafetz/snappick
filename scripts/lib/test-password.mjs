// The password of the test accounts. It is never written in the repository: set TEST_USER_PASSWORD in the environment or in
// scripts/.env.local (ignored by Git). The seed scripts set the test accounts on the remote project to this value.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MIN_LENGTH = 12;
const PLACEHOLDER = '__TEST_USER_PASSWORD__';
const envFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.env.local');

export function testPassword() {
  let value = process.env.TEST_USER_PASSWORD;
  if (!value && existsSync(envFile)) {
    const line = readFileSync(envFile, 'utf8').split(/\r?\n/).find((l) => /^\s*TEST_USER_PASSWORD\s*=/.test(l));
    value = line?.slice(line.indexOf('=') + 1).trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  if (!value || value.length < MIN_LENGTH) {
    throw new Error(`Set TEST_USER_PASSWORD (at least ${MIN_LENGTH} characters) in the environment or in scripts/.env.local.`);
  }
  return value;
}

/** Runs `use` with a temporary copy of a seed SQL file that has the password filled in, and removes the copy afterwards. */
export function withPasswordSql(sqlFile, use) {
  const sql = readFileSync(sqlFile, 'utf8');
  if (!sql.includes(PLACEHOLDER)) return use(sqlFile);
  const escaped = testPassword().replace(/'/g, "''");
  const dir = mkdtempSync(path.join(tmpdir(), 'snappick-seed-'));
  try {
    const copy = path.join(dir, path.basename(sqlFile));
    writeFileSync(copy, sql.replaceAll(PLACEHOLDER, () => escaped), { mode: 0o600 });
    return use(copy);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
