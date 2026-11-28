import { useCurrentFrame } from 'remotion';
import { C, FONT, ip } from '../theme';

export type Segment = { t: string; color?: string; weight?: number };

/**
 * Gradient type-on: letters appear left to right; the newest few are tinted amber, then primary, then settle to
 * their own colour (style reference section 4). Words never break across lines.
 */
export function TypeOn({
  segments,
  start = 0,
  perFrame = 1.4,
  size = 64,
  color = C.ink,
  weight = 500,
  align = 'left',
  lineHeight = 1.15,
  tint = true,
  style,
}: {
  segments: Segment[] | string;
  start?: number;
  perFrame?: number;
  size?: number;
  color?: string;
  weight?: number;
  align?: 'left' | 'center';
  lineHeight?: number;
  tint?: boolean;
  style?: React.CSSProperties;
}) {
  const f = useCurrentFrame();
  const segs: Segment[] = typeof segments === 'string' ? [{ t: segments }] : segments;
  let i = 0;
  const letter = (ch: string, final: string, key: string) => {
    const at = start + i++ / perFrame;
    const age = f - at;
    const c = !tint || age > 7 ? final : age > 3 ? C.primary : C.amber;
    return (
      <span key={key} style={{ opacity: ip(f, [at, at + 5], [0, 1]), color: c, display: 'inline-block', whiteSpace: 'pre', translate: `0 ${ip(f, [at, at + 8], [10, 0])}px` }}>
        {ch}
      </span>
    );
  };
  return (
    <div style={{ fontFamily: FONT, fontSize: size, fontWeight: weight, lineHeight, textAlign: align, color, letterSpacing: -0.5, ...style }}>
      {segs.map((s, si) => {
        const final = s.color ?? color;
        return (
          <span key={si} style={{ fontWeight: s.weight ?? weight }}>
            {s.t.split(/(\s+)/).map((w, wi) =>
              /^\s+$/.test(w) ? (
                [...w].map((ch, ci) => letter(ch, final, `${wi}-${ci}`))
              ) : (
                <span key={wi} style={{ display: 'inline-block', whiteSpace: 'nowrap' }}>
                  {[...w].map((ch, ci) => letter(ch, final, `${wi}-${ci}`))}
                </span>
              ),
            )}
          </span>
        );
      })}
    </div>
  );
}
