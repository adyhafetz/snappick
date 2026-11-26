import AsyncStorage from '@react-native-async-storage/async-storage';

import { isNetworkError } from '@/lib/network-error';
import { supabase } from '@/lib/supabase';
import { enqueueScanUpload, flushOfflineUploadQueue } from './upload-queue';
import { persistScanSession, type PersistScanParams, type PersistScanResult } from './persistence';

/**
 * A scan that could not be saved (usually no network) is kept here with everything needed to save
 * it later: detections, the user's corrections and the photo location. Without this the scan, its
 * feedback and its training image were silently lost whenever the phone was offline.
 */
export interface PendingScanSession {
  params: PersistScanParams;
  imageUri: string;
  attempts: number;
  queuedAt: string;
  lastError?: string | null;
}

const STORAGE_KEY = 'snappick:pending-scan-sessions';
export const MAX_SESSION_ATTEMPTS = 10;
export const MAX_SESSION_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export async function loadPendingSessions(): Promise<PendingScanSession[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PendingScanSession[]) : [];
  } catch {
    return [];
  }
}

async function savePendingSessions(items: PendingScanSession[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (error) {
    console.warn('Failed to save pending scan sessions:', error);
  }
}

// Every read-modify-write of the stored list goes through this chain, so a scan queued while a slow flush is running
// is not overwritten by the flush's result.
let storageLock: Promise<unknown> = Promise.resolve();

function withStorageLock<T>(job: () => Promise<T>): Promise<T> {
  const run = storageLock.then(job, job);
  storageLock = run.catch(() => undefined);
  return run;
}

/** Keeps a scan for later. One entry per scan id, so repeated failures do not duplicate it. */
export function queuePendingScanSession(
  params: PersistScanParams,
  imageUri: string,
  lastError?: string | null
): Promise<void> {
  return withStorageLock(async () => {
    const items = await loadPendingSessions();
    if (items.some((item) => item.params.scanId === params.scanId)) return;
    items.push({ params, imageUri, attempts: 0, queuedAt: new Date().toISOString(), lastError: lastError ?? null });
    await savePendingSessions(items);
  });
}

type SessionFlush = { saved: number; failed: number; dropped: number; skipped: number };

// Only one flush runs at a time; a caller that arrives meanwhile gets the same result instead of saving everything twice.
let flushing: Promise<SessionFlush> | null = null;

export function flushPendingScanSessions(
  currentUserId: string | null | undefined,
  persist: (params: PersistScanParams) => Promise<PersistScanResult> = persistScanSession,
  now: number = Date.now()
): Promise<SessionFlush> {
  flushing ??= runSessionFlush(currentUserId, persist, now).finally(() => { flushing = null; });
  return flushing;
}

/** Takes a scan off the list (or replaces it), keeping whatever else was queued meanwhile. */
function settle(scanId: string, replacement: PendingScanSession | null): Promise<void> {
  return withStorageLock(async () => {
    const items = await loadPendingSessions();
    await savePendingSessions(items.flatMap((item) => (item.params.scanId !== scanId ? [item] : replacement ? [replacement] : [])));
  });
}

async function runSessionFlush(
  currentUserId: string | null | undefined,
  persist: (params: PersistScanParams) => Promise<PersistScanResult>,
  now: number
): Promise<SessionFlush> {
  const items = await withStorageLock(loadPendingSessions);
  const result = { saved: 0, failed: 0, dropped: 0, skipped: 0 };

  for (const item of items) {
    const expired = now - Date.parse(item.queuedAt) > MAX_SESSION_AGE_MS;
    // Never save a scan under another account that signed in on this phone since.
    if (!currentUserId || item.params.userId !== currentUserId) {
      if (expired) {
        result.dropped++;
        await settle(item.params.scanId, null);
      } else result.skipped++;
      continue;
    }

    try {
      const saved = await persist(item.params);
      if (saved.gating.shouldUpload) {
        await enqueueScanUpload({
          scanId: item.params.scanId,
          userId: item.params.userId,
          imageUri: item.imageUri,
          imageWidth: item.params.imageWidth,
          imageHeight: item.params.imageHeight,
        });
      }
      result.saved++;
      await settle(item.params.scanId, null);
    } catch (error) {
      const attempts = isNetworkError(error) ? item.attempts : item.attempts + 1;
      if (attempts >= MAX_SESSION_ATTEMPTS || expired) {
        result.dropped++;
        await settle(item.params.scanId, null);
      } else {
        result.failed++;
        await settle(item.params.scanId, { ...item, attempts, lastError: error instanceof Error ? error.message : String(error) });
      }
    }
  }

  return result;
}

/** Save scans that were taken offline, then upload their photos. Safe to call often (Home focus, app start). */
export async function syncOfflineScans(): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    await flushPendingScanSessions(data.session?.user.id);
  } catch {
    // stay queued
  }
  await flushOfflineUploadQueue();
}
