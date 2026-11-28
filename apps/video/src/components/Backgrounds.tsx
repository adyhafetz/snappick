import { AbsoluteFill } from 'remotion';
import { C } from '../theme';

/** Clean, flat SnapPick background. */
export function Clean() {
  return <AbsoluteFill style={{ background: C.bg }} />;
}

/** Flat dark background for the two contrast scenes. */
export function Night() {
  return <AbsoluteFill style={{ background: '#0f2327' }} />;
}
