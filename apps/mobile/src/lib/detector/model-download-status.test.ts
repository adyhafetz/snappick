import { describe, it, expect, beforeEach } from 'vitest';
import {
  describeModelDownload,
  downloadFraction,
  getModelDownloadState,
  setModelDownloadState,
  subscribeModelDownload,
} from './model-download-status';

describe('downloadFraction', () => {
  it('uses the server size when it sends one', () => {
    expect(downloadFraction(19_000_000, 38_000_000, 12_000_000)).toBe(0.5);
  });
  it('falls back to the registered size when the server sends -1', () => {
    expect(downloadFraction(6_000_000, -1, 12_000_000)).toBe(0.5);
  });
  it('is unknown when neither size is known', () => {
    expect(downloadFraction(6_000_000, -1, null)).toBeNull();
    expect(downloadFraction(6_000_000, -1, 0)).toBeNull();
  });
  it('never goes past 100%', () => {
    expect(downloadFraction(13_000_000, -1, 12_000_000)).toBe(1);
  });
});

describe('describeModelDownload', () => {
  it('shows version, percent and size', () => {
    expect(describeModelDownload({ phase: 'downloading', version: 'v4', fraction: 0.426, totalBytes: 37_895_852 }))
      .toBe('Downloading V4 · 42% of 38 MB');
  });
  it('handles an unknown size and the checksum step', () => {
    expect(describeModelDownload({ phase: 'downloading', version: 'v4', fraction: null, totalBytes: null })).toBe('Downloading V4...');
    expect(describeModelDownload({ phase: 'verifying', version: 'v4' })).toBe('Checking V4...');
    expect(describeModelDownload({ phase: 'idle' })).toBe('');
  });
});

describe('download state', () => {
  beforeEach(() => setModelDownloadState({ phase: 'idle' }));

  it('notifies only on whole-percent changes', () => {
    let calls = 0;
    const unsubscribe = subscribeModelDownload(() => calls++);
    setModelDownloadState({ phase: 'downloading', version: 'v4', fraction: 0.101, totalBytes: 100 });
    setModelDownloadState({ phase: 'downloading', version: 'v4', fraction: 0.105, totalBytes: 100 });
    setModelDownloadState({ phase: 'downloading', version: 'v4', fraction: 0.11, totalBytes: 100 });
    setModelDownloadState({ phase: 'verifying', version: 'v4' });
    setModelDownloadState({ phase: 'idle' });
    unsubscribe();
    setModelDownloadState({ phase: 'verifying', version: 'v5' });
    expect(calls).toBe(4);
    expect(getModelDownloadState()).toEqual({ phase: 'verifying', version: 'v5' });
  });
});
