import { createHash } from 'node:crypto';
import { FINAL_SETUP } from './final-setup';

/** Short hash of test photo refs ("<dataset id>:<photo ref>"); the same rule as the notebook's test_set_fingerprint. */
export function testSetFingerprint(refs: string[]): string {
  return createHash('sha256').update([...refs].sort().join('\n')).digest('hex').slice(0, 16);
}

/**
 * The fingerprint of a run's test photos from the six public datasets only, from its `<run>_test_set.txt`.
 * A retrain also holds out some SnapPick photos, so its full fingerprint differs from the study's; this one still matches
 * when its public test photos are the same.
 */
export function publicTestFingerprint(testSetText: string): string {
  const refs = testSetText.split('\n').map((l) => l.trim()).filter(Boolean).filter((l) => !l.startsWith(`${FINAL_SETUP.poolDataset}:`));
  return testSetFingerprint(refs);
}
