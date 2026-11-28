import { loadFont } from '@remotion/google-fonts/Roboto';
import { Easing, interpolate } from 'remotion';

const roboto = loadFont('normal', { weights: ['400', '500', '700', '900'], subsets: ['latin'] });

/** SnapPick colours and font (same values as apps/web/tailwind.config.ts). */
export const C = {
  primary: '#19806d',
  primaryDark: '#126253',
  ink: '#183e48',
  bg: '#f5f7f2',
  secondary: '#e8efe9',
  muted: '#5b7072',
  border: '#d9e2dc',
  amber: '#e7b73e',
  red: '#b42318',
  white: '#ffffff',
  night: '#081114',
} as const;

export const FONT = roboto.fontFamily;

/** Fast start, soft landing: the "quick slide" of the style reference. */
export const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
export const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

/** interpolate() clamped on both sides with the house easing. */
export function ip(frame: number, input: [number, number], output: [number, number], easing = EASE) {
  return interpolate(frame, input, output, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing });
}
