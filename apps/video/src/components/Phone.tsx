import { C, FONT } from '../theme';

/** Logical size every app screen is drawn at; the phone scales it. */
export const SCREEN_W = 390;
export const SCREEN_H = 844;

/** A phone with SnapPick's dark rounded body. Children are drawn at 390 x 844 and scaled to fit. */
export function Phone({ width = 400, children, dark = false, style }: { width?: number; children: React.ReactNode; dark?: boolean; style?: React.CSSProperties }) {
  const pad = width * 0.03;
  const inner = width - pad * 2;
  const k = inner / SCREEN_W;
  return (
    <div
      style={{
        width,
        height: SCREEN_H * k + pad * 2,
        borderRadius: width * 0.14,
        background: dark ? '#20292c' : '#121c1f',
        padding: pad,
        boxShadow: '0 50px 120px rgba(24,62,72,0.32), 0 10px 30px rgba(24,62,72,0.18), inset 0 0 0 2px rgba(255,255,255,0.12)',
        ...style,
      }}
    >
      <div style={{ width: inner, height: SCREEN_H * k, borderRadius: width * 0.115, overflow: 'hidden', position: 'relative', background: C.bg }}>
        <div style={{ width: SCREEN_W, height: SCREEN_H, scale: String(k), transformOrigin: '0 0', position: 'absolute', left: 0, top: 0, fontFamily: FONT, color: C.ink }}>
          {children}
        </div>
      </div>
    </div>
  );
}

export function StatusBar({ light = false }: { light?: boolean }) {
  const c = light ? '#fff' : C.ink;
  return (
    <div style={{ height: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 26px', fontSize: 15, fontWeight: 700, color: c, position: 'relative', zIndex: 5 }}>
      <span>9:41</span>
      <div style={{ width: 96, height: 26, borderRadius: 14, background: '#0b1214', position: 'absolute', left: SCREEN_W / 2 - 48, top: 10 }} />
      <span style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
        <span style={{ width: 18, height: 10, borderRadius: 2, border: `1.5px solid ${c}`, display: 'inline-block' }} />
      </span>
    </div>
  );
}
