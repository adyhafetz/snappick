// Shared by db-seed.mjs, db-unseed.mjs and seed-training-data.mjs. Everything here acts on the LINKED REMOTE project.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(import.meta.url);

/**
 * The password of every seeded account. It is deliberately simple, for demonstrations, so anyone who knows or guesses an
 * address can sign in to those accounts: keep seeded data only while you need it (scripts/db-unseed.mjs removes it).
 * SEED_PASSWORD in the environment replaces it. It is never given to a real person's account.
 */
export const SEED_PASSWORD = process.env.SEED_PASSWORD || '12345678';

/** The two accounts with a pickup in every state (see seed/accounts.sql). */
export const FEATURED = ['aisyah.rahman@example.com', 'weijie.lim@example.com'];

/** SQL condition that is true for accounts made by the seeder. Users cannot change raw_app_meta_data. */
export const IS_SEEDED = "raw_app_meta_data ->> 'seeded' = 'true'";

/** Both seed files as one transaction, with the password filled in. */
export function seedSql() {
  const escaped = SEED_PASSWORD.replace(/'/g, "''");
  const parts = ['community.sql', 'accounts.sql'].map((f) => fs.readFileSync(path.join(root, 'scripts/seed', f), 'utf8'));
  return `begin;\n${parts.join('\n').replaceAll('__SEED_PASSWORD__', () => escaped)}\ncommit;\n`;
}

function query(sql, flags) {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'snappick-seed-'));
  try {
    const file = path.join(dir, 'query.sql');
    fs.writeFileSync(file, sql, { mode: 0o600 });
    return execSync(`npx supabase db query --linked ${flags} -f "${file}"`, { cwd: root, encoding: 'utf-8', stdio: 'pipe' });
  } catch (error) {
    throw new Error(`The database refused the query:\n${error.stderr || error.stdout || error.message}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Runs statements that change data. */
export const runSql = (sql) => {
  query(sql, '--yes');
};

/** Runs one SELECT in a read-only transaction and returns its rows. */
export function selectRows(sql) {
  const out = query(sql, '--read-only -o json --agent no');
  const start = out.indexOf('[');
  if (start < 0) throw new Error(`Unexpected answer from the database:\n${out}`);
  return JSON.parse(out.slice(start, out.lastIndexOf(']') + 1));
}

function readEnv(file) {
  const values = {};
  if (!fs.existsSync(file)) return values;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match) values[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
  return values;
}

/** Signs in as a seeded account, the way the app does (public URL and key only). */
export async function signIn(email) {
  const env = readEnv(path.join(root, 'apps/mobile/.env'));
  const url = process.env.SUPABASE_URL ?? env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY ?? env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_ANON_KEY, or fill apps/mobile/.env.');
  const { createClient } = require(path.join(root, 'scripts/node_modules/@supabase/supabase-js'));
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password: SEED_PASSWORD });
  if (error) throw new Error(`Cannot sign in as ${email}: ${error.message}. Was the password changed, or is SEED_PASSWORD different?`);
  return { client, id: data.user.id, email };
}

/** A photo downscaled like the app does it. */
export async function appPhoto(file) {
  const sharp = require(path.join(root, 'apps/admin/node_modules/sharp'));
  return sharp(file).rotate().resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 65, mozjpeg: true }).toBuffer();
}
