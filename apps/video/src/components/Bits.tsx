import { Img, staticFile } from 'remotion';
import { C, FONT, ip } from '../theme';

/** The SnapPick mark (same path as apps/web/public/brand/logo.svg). */
export const LOGO_PATH =
  'M72 0C91.1 0 109.41 7.59 122.91 21.09C136.41 34.59 144 52.9 144 72C144 91.1 136.41 109.41 122.91 122.91C109.41 136.41 91.1 144 72 144C52.9 144 34.59 136.41 21.09 122.91C7.59 109.41 0 91.1 0 72C0 52.9 7.59 34.59 21.09 21.09C34.59 7.59 52.9 0 72 0ZM40.32 99.36C33.12 64.8 60.48 38.88 105.12 36C74.88 46.08 51.84 67.68 40.32 99.36ZM48.96 103.68C54.72 74.88 74.88 54.72 106.56 43.2C106.56 53.28 103.68 61.92 97.92 70.56C77.76 74.88 61.92 86.4 48.96 103.68ZM57.6 108C67.68 89.28 80.64 80.64 93.6 77.76C83.52 97.92 72 106.56 57.6 108Z';

export function LogoMark({ size = 120, color = C.primary, style }: { size?: number; color?: string; style?: React.CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 144 144" style={style}>
      <path fillRule="evenodd" d={LOGO_PATH} fill={color} />
    </svg>
  );
}

/** Floating card: white, thin border, wide soft shadow (clean, no blur or gradient). */
export const glass: React.CSSProperties = {
  background: '#ffffff',
  border: `1px solid ${C.border}`,
  borderRadius: 28,
  boxShadow: '0 24px 60px rgba(24,62,72,0.10)',
  fontFamily: FONT,
  color: C.ink,
};

/** White app card, as in the app. */
export const card: React.CSSProperties = {
  background: '#fff',
  border: `1px solid ${C.border}`,
  borderRadius: 24,
  boxShadow: '0 2px 8px rgba(24,62,72,0.05)',
};

export function Item({ name, h, style }: { name: string; h: number; style?: React.CSSProperties }) {
  return <Img src={staticFile(`items/${name}.png`)} style={{ height: h, ...style }} />;
}

export function Chip({ children, bg, color, style }: { children: React.ReactNode; bg: string; color: string; style?: React.CSSProperties }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: bg, color, borderRadius: 999, padding: '6px 14px', fontSize: 15, fontWeight: 700, fontFamily: FONT, ...style }}>
      {children}
    </span>
  );
}
