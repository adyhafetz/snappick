import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { isNetworkError } from '@/lib/network-error';
import { prepareScanImage, uploadScanImage } from './upload';

export interface QueueItem {
  id: string;
  scanId: string;
  userId: string;
  imageUri: string;
  imageWidth: number;
  imageHeight: number;
  status: 'pending' | 'uploading' | 'done' | 'failed' | 'skipped';
  attempts: number;
  lastAttemptAt?: string | null;
  lastError?: string | null;
  createdAt: string;
}

const STORAGE_KEY = 'snappick:scan-upload-queue';
const MAX_ATTEMPTS = 5;

/**
 * Loads the offline upload queue from local storage.
 */
export async function loadUploadQueue(): Promise<QueueItem[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as QueueItem[];
  } catch (error) {
    console.warn('Failed to load upload queue from storage:', error);
    return [];
  }
}

/**
 * Saves the offline upload queue to local storage.
 */
export async function saveUploadQueue(queue: QueueItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
  } catch (error) {
    console.warn('Failed to save upload queue to storage:', error);
  }
}

// Every read-modify-write of the stored queue goes through this chain, so overlapping callers (screen focus, enqueue,
// syncOfflineScans) cannot overwrite each other's changes.
let storageLock: Promise<unknown> = Promise.resolve();

function withStorageLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = storageLock.then(fn, fn);
  storageLock = run.catch(() => undefined);
  return run;
}

type FlushResult = { processed: number; succeeded: number; failed: number };

/**
 * Enqueues a scan image for upload in the offline-resilient queue.
 */
export function enqueueScanUpload(
  params: Omit<QueueItem, 'id' | 'status' | 'attempts' | 'createdAt'>
): Promise<QueueItem> {
  return withStorageLock(async () => {
    const queue = await loadUploadQueue();

    // Avoid duplicate enqueue for same scanId
    const existing = queue.find((item) => item.scanId === params.scanId);
    if (existing) {
      return existing;
    }

    const newItem: QueueItem = {
      ...params,
      id: `queue-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      status: 'pending',
      attempts: 0,
      createdAt: new Date().toISOString(),
    };

    queue.push(newItem);
    await saveUploadQueue(queue);

    return newItem;
  });
}

/** Skipped (given up) records kept locally for history; finished uploads are removed. */
const MAX_SKIPPED_RECORDS = 20;

/** Applies a change to one stored item by id (re-reading the queue, so concurrent enqueues are kept), then prunes. */
function updateStoredItem(id: string, change: (item: QueueItem) => void): Promise<void> {
  return withStorageLock(async () => {
    const queue = await loadUploadQueue();
    const stored = queue.find((item) => item.id === id);
    if (stored) change(stored);
    const recentSkipped = queue
      .filter((item) => item.status === 'skipped')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, MAX_SKIPPED_RECORDS);
    const kept = queue.filter((item) => {
      if (item.status === 'done') return false;
      if (item.status === 'skipped') return recentSkipped.includes(item);
      return true;
    });
    await saveUploadQueue(kept);
  });
}

async function currentUserId(): Promise<string | undefined> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.id;
  } catch {
    return undefined;
  }
}

async function runFlush(userId: string | undefined): Promise<FlushResult> {
  let succeeded = 0;
  let failed = 0;
  let processed = 0;
  // Never upload a scan queued by another account that signed in on this phone since: storage would reject it.
  const activeUserId = userId ?? (await currentUserId());
  if (!activeUserId) return { processed, succeeded, failed };

  const queue = await withStorageLock(loadUploadQueue);
  if (!queue.some((item) => item.userId === activeUserId && item.status !== 'skipped')) return { processed, succeeded, failed };

  // Sharing may have been switched off since the photo was queued. If the profile cannot be read, try again later.
  const { data: consent, error: consentError } = await supabase
    .from('profiles')
    .select('image_storage_consent,training_opt_in')
    .eq('id', activeUserId)
    .single();
  if (consentError || !consent) return { processed, succeeded, failed };
  if (!consent.image_storage_consent || !consent.training_opt_in) {
    await withStorageLock(async () => {
      await saveUploadQueue((await loadUploadQueue()).filter((item) => item.userId !== activeUserId));
    });
    return { processed, succeeded, failed };
  }

  const pendingItems = queue.filter(
    (item) =>
      item.userId === activeUserId &&
      (item.status === 'pending' || item.status === 'uploading' || (item.status === 'failed' && item.attempts < MAX_ATTEMPTS))
  );

  for (const item of pendingItems) {
    processed++;
    const attempts = item.attempts + 1;
    const lastAttemptAt = new Date().toISOString();
    await updateStoredItem(item.id, (stored) => {
      stored.status = 'uploading';
      stored.attempts = attempts;
      stored.lastAttemptAt = lastAttemptAt;
    });

    try {
      // 1. Prepare image (max 800px, EXIF stripped, quality 0.65)
      const prepared = await prepareScanImage(item.imageUri, item.imageWidth, item.imageHeight);

      // 2. Upload to private 'scans' bucket
      await uploadScanImage(item.userId, item.scanId, prepared.bytes);

      // 3. Mark success on server metadata tables
      await supabase.from('feedback_samples').update({ upload_status: 'done' }).eq('scan_id', item.scanId);

      await supabase.from('scan_upload_queue').upsert(
        {
          scan_id: item.scanId,
          user_id: item.userId,
          status: 'done',
          attempts,
          last_attempt_at: lastAttemptAt,
        },
        { onConflict: 'scan_id' }
      );

      await updateStoredItem(item.id, (stored) => {
        stored.status = 'done';
        stored.lastError = null;
      });
      succeeded++;
    } catch (err) {
      failed++;
      const errorMessage = err instanceof Error ? err.message : String(err);
      // No connection says nothing about this photo: give the attempt back and try the whole queue again later.
      if (isNetworkError(err)) {
        await updateStoredItem(item.id, (stored) => {
          stored.status = 'pending';
          stored.attempts = item.attempts;
          stored.lastError = errorMessage;
        });
        break;
      }
      const status = attempts >= MAX_ATTEMPTS ? 'skipped' : 'failed';
      await updateStoredItem(item.id, (stored) => {
        stored.status = status;
        stored.lastError = errorMessage;
      });

      // Update server state if reachable
      try {
        await supabase.from('scan_upload_queue').upsert(
          {
            scan_id: item.scanId,
            user_id: item.userId,
            status,
            attempts,
            last_attempt_at: lastAttemptAt,
            last_error: errorMessage,
          },
          { onConflict: 'scan_id' }
        );
      } catch {
        // Ignore secondary error while updating status table
      }
    }
  }

  return { processed, succeeded, failed };
}

let flushRunning: Promise<FlushResult> | null = null;
let flushNext: Promise<FlushResult> | null = null;

function startFlush(userId: string | undefined): Promise<FlushResult> {
  const run = runFlush(userId).finally(() => {
    if (flushRunning === run) flushRunning = null;
  });
  flushRunning = run;
  return run;
}

/**
 * Flushes/processes the signed-in user's pending upload tasks in the offline queue.
 * Safe to call on reconnect, app focus, or background job: only one flush runs at a time, and callers that arrive
 * meanwhile share one follow-up flush (so an item enqueued during a flush is still picked up).
 */
export function flushOfflineUploadQueue(userId?: string): Promise<FlushResult> {
  if (!flushRunning) return startFlush(userId);
  if (!flushNext) {
    flushNext = flushRunning
      .catch(() => undefined)
      .then(() => {
        flushNext = null;
        return startFlush(userId);
      });
  }
  return flushNext;
}
