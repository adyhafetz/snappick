import { beforeEach, describe, expect, it, vi } from 'vitest';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  enqueueScanUpload,
  flushOfflineUploadQueue,
  loadUploadQueue,
} from './upload-queue';
import * as uploadModule from './upload';

vi.mock('expo-image-manipulator', () => ({
  manipulateAsync: vi.fn(),
  SaveFormat: { JPEG: 'jpeg' },
}));

vi.mock('@react-native-async-storage/async-storage', () => {
  let store: Record<string, string> = {};
  return {
    default: {
      getItem: vi.fn(async (key: string) => store[key] ?? null),
      setItem: vi.fn(async (key: string, value: string) => {
        store[key] = value;
      }),
      removeItem: vi.fn(async (key: string) => {
        delete store[key];
      }),
      clear: vi.fn(async () => {
        store = {};
      }),
    },
  };
});

/** What the profile read returns during a flush. */
const consent = vi.hoisted(() => ({
  value: { image_storage_consent: true, training_opt_in: true } as { image_storage_consent: boolean; training_opt_in: boolean } | null,
  error: null as Error | null,
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: vi.fn(async () => ({ data: { session: { user: { id: 'user-abc' } } } })) },
    from: vi.fn(() => ({
      update: vi.fn(() => ({
        eq: vi.fn(async () => ({ error: null })),
      })),
      upsert: vi.fn(async () => ({ error: null })),
      select: vi.fn(() => ({ eq: vi.fn(() => ({ single: vi.fn(async () => ({ data: consent.value, error: consent.error })) })) })),
    })),
  },
}));

describe('Offline Upload Queue', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await AsyncStorage.clear();
    consent.value = { image_storage_consent: true, training_opt_in: true };
    consent.error = null;
  });

  it('enqueues a scan upload item', async () => {
    const item = await enqueueScanUpload({
      scanId: 'scan-123',
      userId: 'user-abc',
      imageUri: 'file:///photo.jpg',
      imageWidth: 1000,
      imageHeight: 1000,
    });

    expect(item.scanId).toBe('scan-123');
    expect(item.status).toBe('pending');
    expect(item.attempts).toBe(0);

    const queue = await loadUploadQueue();
    expect(queue.length).toBe(1);
    expect(queue[0]?.scanId).toBe('scan-123');
  });

  it('prevents duplicate enqueueing for the same scanId', async () => {
    await enqueueScanUpload({
      scanId: 'scan-123',
      userId: 'user-abc',
      imageUri: 'file:///photo.jpg',
      imageWidth: 1000,
      imageHeight: 1000,
    });

    const duplicate = await enqueueScanUpload({
      scanId: 'scan-123',
      userId: 'user-abc',
      imageUri: 'file:///photo.jpg',
      imageWidth: 1000,
      imageHeight: 1000,
    });

    const queue = await loadUploadQueue();
    expect(queue.length).toBe(1);
    expect(duplicate.scanId).toBe('scan-123');
  });

  it('flushes pending queue items successfully when online', async () => {
    vi.spyOn(uploadModule, 'prepareScanImage').mockResolvedValueOnce({
      uri: 'file:///resized.jpg',
      width: 800,
      height: 800,
      base64: 'mock-base64',
      bytes: new Uint8Array([1, 2, 3]),
    });

    vi.spyOn(uploadModule, 'uploadScanImage').mockResolvedValueOnce('user-abc/scan-123.jpg');

    await enqueueScanUpload({
      scanId: 'scan-123',
      userId: 'user-abc',
      imageUri: 'file:///photo.jpg',
      imageWidth: 1000,
      imageHeight: 1000,
    });

    const result = await flushOfflineUploadQueue();
    expect(result.processed).toBe(1);
    expect(result.succeeded).toBe(1);
    expect(result.failed).toBe(0);

    // Completed items should be pruned
    const queue = await loadUploadQueue();
    expect(queue.length).toBe(0);
  });

  it('retains item and records error when upload fails (e.g. offline/airplane mode)', async () => {
    vi.spyOn(uploadModule, 'prepareScanImage').mockRejectedValueOnce(
      new Error('Network request failed: device offline')
    );

    await enqueueScanUpload({
      scanId: 'scan-offline',
      userId: 'user-abc',
      imageUri: 'file:///photo.jpg',
      imageWidth: 1000,
      imageHeight: 1000,
    });

    const result = await flushOfflineUploadQueue();
    expect(result.processed).toBe(1);
    expect(result.succeeded).toBe(0);
    expect(result.failed).toBe(1);

    // The item stays queued with the error, and a missing connection does not use up one of its attempts.
    const queue = await loadUploadQueue();
    expect(queue.length).toBe(1);
    expect(queue[0]?.scanId).toBe('scan-offline');
    expect(queue[0]?.attempts).toBe(0);
    expect(queue[0]?.status).toBe('pending');
    expect(queue[0]?.lastError).toContain('device offline');
  });

  it('only uploads items of the signed-in user', async () => {
    const prepare = vi.spyOn(uploadModule, 'prepareScanImage').mockResolvedValue({
      uri: 'file:///resized.jpg', width: 800, height: 800, base64: 'x', bytes: new Uint8Array([1]),
    });
    vi.spyOn(uploadModule, 'uploadScanImage').mockResolvedValue('path.jpg');
    const base = { imageUri: 'file:///photo.jpg', imageWidth: 1000, imageHeight: 1000 };
    await enqueueScanUpload({ ...base, scanId: 'mine', userId: 'user-abc' });
    await enqueueScanUpload({ ...base, scanId: 'theirs', userId: 'user-other' });

    const result = await flushOfflineUploadQueue();
    expect(result.processed).toBe(1);
    expect(prepare).toHaveBeenCalledTimes(1);
    const queue = await loadUploadQueue();
    expect(queue.map((i) => i.scanId)).toEqual(['theirs']);
    expect(queue[0]?.status).toBe('pending');
    expect(queue[0]?.attempts).toBe(0);
  });

  it('does not upload the same item twice when flushes overlap', async () => {
    const prepare = vi.spyOn(uploadModule, 'prepareScanImage').mockResolvedValue({
      uri: 'file:///resized.jpg', width: 800, height: 800, base64: 'x', bytes: new Uint8Array([1]),
    });
    vi.spyOn(uploadModule, 'uploadScanImage').mockResolvedValue('path.jpg');
    await enqueueScanUpload({ scanId: 's1', userId: 'user-abc', imageUri: 'file:///a.jpg', imageWidth: 10, imageHeight: 10 });

    const results = await Promise.all([flushOfflineUploadQueue(), flushOfflineUploadQueue(), flushOfflineUploadQueue()]);
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(results.reduce((n, r) => n + r.succeeded, 0)).toBe(1);
    expect(await loadUploadQueue()).toHaveLength(0);
  });

  it('keeps an item enqueued while a flush is running', async () => {
    let release: () => void = () => {};
    vi.spyOn(uploadModule, 'prepareScanImage').mockImplementation(async () => {
      await new Promise<void>((resolve) => { release = resolve; });
      return { uri: 'u', width: 1, height: 1, base64: 'x', bytes: new Uint8Array([1]) };
    });
    vi.spyOn(uploadModule, 'uploadScanImage').mockResolvedValue('path.jpg');
    await enqueueScanUpload({ scanId: 's1', userId: 'user-abc', imageUri: 'file:///a.jpg', imageWidth: 10, imageHeight: 10 });
    const flush = flushOfflineUploadQueue();
    await vi.waitFor(() => expect(release).not.toBe(undefined));
    await new Promise((r) => setTimeout(r, 0));
    await enqueueScanUpload({ scanId: 's2', userId: 'user-abc', imageUri: 'file:///b.jpg', imageWidth: 10, imageHeight: 10 });
    release();
    await flush;
    const queue = await loadUploadQueue();
    expect(queue.map((i) => i.scanId)).toEqual(['s2']);
  });

  it('prunes skipped records to the 20 most recent', async () => {
    const items = Array.from({ length: 25 }, (_, n) => ({
      id: 'q' + n, scanId: 'old' + n, userId: 'user-abc', imageUri: 'f', imageWidth: 1, imageHeight: 1,
      status: 'skipped', attempts: 5, createdAt: new Date(2026, 0, 1, 0, n).toISOString(),
    }));
    await AsyncStorage.setItem('snappick:scan-upload-queue', JSON.stringify(items));
    vi.spyOn(uploadModule, 'prepareScanImage').mockRejectedValue(new Error('offline'));
    await enqueueScanUpload({ scanId: 'new', userId: 'user-abc', imageUri: 'f', imageWidth: 1, imageHeight: 1 });
    await flushOfflineUploadQueue();
    const queue = await loadUploadQueue();
    expect(queue.filter((i) => i.status === 'skipped')).toHaveLength(20);
    expect(queue.some((i) => i.scanId === 'new')).toBe(true);
  });

  const queued = { scanId: 'scan-c', userId: 'user-abc', imageUri: 'file:///c.jpg', imageWidth: 10, imageHeight: 10 };

  it('drops queued photos once sharing is switched off', async () => {
    await enqueueScanUpload(queued);
    consent.value = { image_storage_consent: true, training_opt_in: false };
    const result = await flushOfflineUploadQueue('user-abc');
    expect(result.processed).toBe(0);
    expect(await loadUploadQueue()).toEqual([]);
  });

  it('keeps queued photos, without counting an attempt, while the profile cannot be read', async () => {
    await enqueueScanUpload(queued);
    consent.value = null;
    consent.error = new Error('offline');
    const result = await flushOfflineUploadQueue('user-abc');
    expect(result.processed).toBe(0);
    expect((await loadUploadQueue())[0]?.attempts).toBe(0);
  });
});
