/**
 * The owner's Google Drive, used for the training photos: folder snappick/images. Server only. The client id and secret
 * come from the server's environment; the refresh token Google returns is stored encrypted in ml/data (never in Git, the
 * browser or the database).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { takenAtFromName } from '../lab/own-photos';
import { PATHS, writeAtomic } from '../lab/server/data';
import { importOwnPhoto } from '../lab/server/pool';
import { authUrl, FOLDER_TYPE, folderQuery, grantedAll, IMAGE_FOLDER, IMAGE_TYPES, imagesQuery, MAX_FILE_BYTES, ROOT_FOLDER, safeName, seal, unseal } from './core';

const API = 'https://www.googleapis.com/drive/v3';

export function driveConfig() {
  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  const site = (process.env.ADMIN_URL || 'http://localhost:3001').replace(/\/+$/, '');
  return { clientId, clientSecret, site, redirectUri: `${site}/api/drive/callback` };
}
type Config = NonNullable<ReturnType<typeof driveConfig>>;

function config(): Config {
  const c = driveConfig();
  if (!c) throw new Error('Google Drive is not set up: add GOOGLE_DRIVE_CLIENT_ID and GOOGLE_DRIVE_CLIENT_SECRET to the admin settings.');
  return c;
}

interface Saved {
  token: string;
  email: string | null;
  connectedAt: string;
  folders?: { root: string; images: string };
}

const tokenFile = () => path.join(PATHS.data, 'google-drive.json');
const seenFile = () => path.join(PATHS.mine, '_drive.json');

function readSaved(): Saved | null {
  try {
    return JSON.parse(fs.readFileSync(tokenFile(), 'utf8')) as Saved;
  } catch {
    return null;
  }
}

function writeSaved(s: Saved) {
  writeAtomic(tokenFile(), JSON.stringify(s, null, 1) + '\n');
  try {
    fs.chmodSync(tokenFile(), 0o600);
  } catch {
    // Windows has no such permissions.
  }
}

/** Drive files already brought into the photo pool, so a deleted photo does not come back. */
function readSeen(): Set<string> {
  try {
    const list = (JSON.parse(fs.readFileSync(seenFile(), 'utf8')) as { files?: unknown }).files;
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}
const markSeen = (id: string) => writeAtomic(seenFile(), JSON.stringify({ files: [...readSeen().add(id)] }, null, 1) + '\n');

export const newState = () => crypto.randomBytes(24).toString('base64url');
export const connectUrl = (state: string) => authUrl(config().clientId, config().redirectUri, state);

async function tokenRequest(params: Record<string, string>) {
  const c = config();
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c.clientId, client_secret: c.clientSecret, ...params }),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; scope?: string; error?: string };
  return { ok: res.ok, ...body };
}

async function accessToken(): Promise<string> {
  const saved = readSaved();
  const refresh = saved && unseal(saved.token, config().clientSecret);
  if (!refresh) throw new Error('Google Drive is not connected. Press Connect Google Drive.');
  const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: refresh });
  if (!t.ok || !t.access_token) {
    if (t.error === 'invalid_grant') {
      fs.rmSync(tokenFile(), { force: true });
      throw new Error('Google no longer accepts the saved connection. Connect Google Drive again.');
    }
    throw new Error(`Google refused the connection (${t.error ?? 'unknown error'}).`);
  }
  return t.access_token;
}

async function call(token: string, url: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(`Google Drive: ${body?.error?.message ?? `HTTP ${res.status}`}`);
  }
  return res;
}

async function findFolder(token: string, name: string, parent: string): Promise<string | null> {
  const q = new URLSearchParams({ q: folderQuery(name, parent), fields: 'files(id)', orderBy: 'createdTime', pageSize: '1' });
  const body = (await (await call(token, `${API}/files?${q}`)).json()) as { files?: { id: string }[] };
  return body.files?.[0]?.id ?? null;
}

async function createFolder(token: string, name: string, parent: string): Promise<string> {
  const res = await call(token, `${API}/files?fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: FOLDER_TYPE, parents: [parent] }),
  });
  return ((await res.json()) as { id: string }).id;
}

/** snappick/images in My Drive: found when it exists, created when it does not. */
async function ensureFolders(token: string): Promise<{ root: string; images: string }> {
  const root = (await findFolder(token, ROOT_FOLDER, 'root')) ?? (await createFolder(token, ROOT_FOLDER, 'root'));
  const images = (await findFolder(token, IMAGE_FOLDER, root)) ?? (await createFolder(token, IMAGE_FOLDER, root));
  const saved = readSaved();
  if (saved) writeSaved({ ...saved, folders: { root, images } });
  return { root, images };
}

/** Finishes the connection after Google sends the owner back. */
export async function finishConnect(code: string): Promise<void> {
  const c = config();
  const t = await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: c.redirectUri });
  if (!t.ok || !t.refresh_token || !t.access_token) throw new Error(`Google did not complete the connection (${t.error ?? 'no refresh token'}).`);
  if (!grantedAll(t.scope ?? '')) throw new Error('Allow both Drive permissions on the Google screen, then connect again.');
  const about = (await (await call(t.access_token, `${API}/about?fields=user(emailAddress)`)).json()) as { user?: { emailAddress?: string } };
  writeSaved({ token: seal(t.refresh_token, c.clientSecret), email: about.user?.emailAddress ?? null, connectedAt: new Date().toISOString() });
  await ensureFolders(t.access_token);
}

export async function disconnect(): Promise<void> {
  const saved = readSaved();
  const refresh = saved && driveConfig() && unseal(saved.token, config().clientSecret);
  fs.rmSync(tokenFile(), { force: true });
  if (refresh) {
    // Also tell Google, so the permission disappears from the account. A failure leaves nothing stored here.
    await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: refresh }) }).catch(() => undefined);
  }
}

interface DriveImage {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  createdTime: string;
}

async function listImages(token: string, folder: string): Promise<DriveImage[]> {
  const files: DriveImage[] = [];
  let pageToken = '';
  do {
    const q = new URLSearchParams({ q: imagesQuery(folder), fields: 'nextPageToken,files(id,name,mimeType,size,createdTime)', pageSize: '1000', orderBy: 'name', ...(pageToken ? { pageToken } : {}) });
    const body = (await (await call(token, `${API}/files?${q}`)).json()) as { files?: DriveImage[]; nextPageToken?: string };
    files.push(...(body.files ?? []));
    pageToken = body.nextPageToken ?? '';
  } while (pageToken);
  return files;
}

const usable = (f: DriveImage) => IMAGE_TYPES.includes(f.mimeType) && Number(f.size ?? 0) <= MAX_FILE_BYTES;

export async function status() {
  const c = driveConfig();
  if (!c) return { configured: false, connected: false } as const;
  const saved = readSaved();
  if (!saved || !unseal(saved.token, c.clientSecret)) return { configured: true, connected: false } as const;
  try {
    const token = await accessToken();
    const folders = await ensureFolders(token);
    const all = await listImages(token, folders.images);
    const seen = readSeen();
    const fresh = all.filter((f) => !seen.has(f.id));
    return {
      configured: true,
      connected: true,
      email: saved.email,
      folderUrl: `https://drive.google.com/drive/folders/${folders.images}`,
      total: all.length,
      waiting: fresh.filter(usable).length,
      skipped: fresh.filter((f) => !usable(f)).length,
    } as const;
  } catch (e) {
    return { configured: true, connected: readSaved() !== null, email: saved.email, error: e instanceof Error ? e.message : String(e) } as const;
  }
}

/** Brings the photos not seen before into the pool (upright, shrunk, location removed), oldest first. */
export async function importFromDrive(limit = 100): Promise<{ added: number; failed: string[]; left: number }> {
  const token = await accessToken();
  const { images } = await ensureFolders(token);
  const seen = readSeen();
  const fresh = (await listImages(token, images))
    .filter((f) => !seen.has(f.id) && usable(f))
    .map((f) => ({ ...f, takenAt: takenAtFromName(f.name) ?? Date.parse(f.createdTime) }))
    .sort((a, b) => a.takenAt - b.takenAt);
  let added = 0;
  const failed: string[] = [];
  for (const f of fresh.slice(0, limit)) {
    try {
      const bytes = Buffer.from(await (await call(token, `${API}/files/${encodeURIComponent(f.id)}?alt=media`)).arrayBuffer());
      await importOwnPhoto(bytes, f.takenAt);
      markSeen(f.id);
      added += 1;
    } catch {
      failed.push(f.name);
    }
  }
  return { added, failed, left: Math.max(0, fresh.length - limit) };
}

/** Saves one photo chosen in the admin to snappick/images and adds it to the pool. */
export async function uploadPhoto(name: string, type: string, bytes: Buffer, takenAt: number | null): Promise<void> {
  if (!IMAGE_TYPES.includes(type)) throw new Error('Use a JPEG, PNG or WebP photo.');
  if (!bytes.length || bytes.length > MAX_FILE_BYTES) throw new Error('A photo must be under 25 MB.');
  // A file that is not a readable photo is refused before it reaches Drive.
  await sharp(bytes).metadata().catch(() => {
    throw new Error('That file could not be read as a photo.');
  });
  const token = await accessToken();
  const { images } = await ensureFolders(token);
  const file = safeName(name);
  const boundary = `snappick-${crypto.randomUUID()}`;
  const head = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: file, parents: [images] })}\r\n--${boundary}\r\nContent-Type: ${type}\r\n\r\n`;
  const res = await call(token, 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: new Uint8Array(Buffer.concat([Buffer.from(head, 'utf8'), bytes, Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8')])),
  });
  const { id } = (await res.json()) as { id: string };
  // Marked as added only once it is in the pool: if that step fails, "Add new from Drive" picks it up.
  await importOwnPhoto(bytes, takenAtFromName(file) ?? takenAt);
  markSeen(id);
}
