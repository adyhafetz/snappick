/** The pure parts of the Google Drive connection (no network, no files), so they can be unit tested. */
import crypto from 'node:crypto';

/**
 * drive.file: create the folders and save the photos uploaded here. drive.readonly: also see photos the owner drops into
 * the folder with the Drive app (a restricted scope: Google shows an "unverified app" warning when connecting).
 */
export const SCOPES = ['https://www.googleapis.com/auth/drive.file', 'https://www.googleapis.com/auth/drive.readonly'];

export const ROOT_FOLDER = 'snappick';
export const IMAGE_FOLDER = 'images';
export const FOLDER_TYPE = 'application/vnd.google-apps.folder';
/** The formats the photo import can read. */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export function authUrl(clientId: string, redirectUri: string, state: string): string {
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES.join(' '),
    // "offline" with "consent" makes Google return a refresh token, so the owner connects only once.
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

/** True when Google granted everything that was asked (the owner can untick boxes on the consent screen). */
export const grantedAll = (scope: string): boolean => SCOPES.every((s) => scope.split(/\s+/).includes(s));

/** A value inside a Drive search query. */
export const quote = (value: string): string => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

export const folderQuery = (name: string, parent: string): string =>
  `name = ${quote(name)} and mimeType = ${quote(FOLDER_TYPE)} and ${quote(parent)} in parents and trashed = false`;

export const imagesQuery = (folder: string): string => `${quote(folder)} in parents and trashed = false and mimeType != ${quote(FOLDER_TYPE)}`;

/** A file name safe to store: no folders or control characters, at most 120 characters, the ending kept. */
export function safeName(name: string): string {
  const clean = (name.split(/[\\/]/).pop() ?? '').replace(/[\u0000-\u001f]/g, '').trim() || 'photo.jpg';
  if (clean.length <= 120) return clean;
  const dot = clean.lastIndexOf('.');
  const ext = dot > 0 ? clean.slice(dot).slice(0, 10) : '';
  return clean.slice(0, 120 - ext.length) + ext;
}

const key = (secret: string) => crypto.createHash('sha256').update(`snappick-drive:${secret}`).digest();

/** The stored token is encrypted with a key made from the client secret, so the file alone (a backup, a copy) is useless. */
export function seal(text: string, secret: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(secret), iv);
  const data = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
}

export function unseal(sealed: string, secret: string): string | null {
  try {
    const [iv, tag, data] = sealed.split('.').map((p) => Buffer.from(p, 'base64'));
    const d = crypto.createDecipheriv('aes-256-gcm', key(secret), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}
