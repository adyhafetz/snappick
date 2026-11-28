import { tr } from '../i18n';
/**
 * Shared progress of a detector download, so every screen shows the same state whichever screen started it
 * (the Home screen's update prompt or the Profile button). Plain module state: no React in here.
 */
export type ModelDownloadState =
  | { phase: 'idle' }
  | { phase: 'downloading'; version: string; fraction: number | null; totalBytes: number | null }
  | { phase: 'verifying'; version: string };

const IDLE: ModelDownloadState = { phase: 'idle' };
let state: ModelDownloadState = IDLE;
const listeners = new Set<() => void>();

export function getModelDownloadState(): ModelDownloadState {
  return state;
}

export function subscribeModelDownload(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setModelDownloadState(next: ModelDownloadState): void {
  if (sameState(state, next)) return;
  state = next.phase === 'idle' ? IDLE : next;
  for (const listener of listeners) listener();
}

/** Only whole-percent changes count, so a 36 MB download does not re-render the screen thousands of times. */
function sameState(a: ModelDownloadState, b: ModelDownloadState): boolean {
  if (a.phase !== b.phase) return false;
  if (a.phase === 'downloading' && b.phase === 'downloading') {
    return a.version === b.version && percent(a.fraction) === percent(b.fraction) && a.totalBytes === b.totalBytes;
  }
  if (a.phase === 'verifying' && b.phase === 'verifying') return a.version === b.version;
  return true;
}

function percent(fraction: number | null): number | null {
  return fraction === null ? null : Math.floor(fraction * 100);
}

/**
 * Download progress between 0 and 1, or null when the size is unknown. Uses the server's size when it sends one
 * (`totalBytes` is -1 when it does not), otherwise the size registered for the model.
 */
export function downloadFraction(bytesWritten: number, totalBytes: number, expectedBytes?: number | null): number | null {
  const total = totalBytes > 0 ? totalBytes : expectedBytes && expectedBytes > 0 ? expectedBytes : null;
  if (total === null || !Number.isFinite(bytesWritten) || bytesWritten < 0) return null;
  return Math.min(1, bytesWritten / total);
}

function formatMb(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(bytes >= 10_000_000 ? 0 : 1)} MB`;
}

/** One short line for the screen, e.g. "Downloading V4 · 42% of 38 MB". Empty when nothing is downloading. */
export function describeModelDownload(s: ModelDownloadState): string {
  if (s.phase === 'idle') return '';
  const name = s.version.toUpperCase();
  if (s.phase === 'verifying') return tr('Checking {version}...', { version: name });
  if (s.fraction === null) return tr('Downloading {version}...', { version: name });
  const values = { version: name, percent: percent(s.fraction) ?? 0 };
  return s.totalBytes && s.totalBytes > 0
    ? tr('Downloading {version} · {percent}% of {size}', { ...values, size: formatMb(s.totalBytes) })
    : tr('Downloading {version} · {percent}%', values);
}
