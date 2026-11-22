'use client';

import { useRef } from 'react';
import { CLASS_COLORS } from '@/lib/lab/preprocess';
import type { Box, PhotoItem } from '@/lib/lab/own-photos';

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/**
 * A photo with its boxes. With onChange it edits one box: drag on empty space to draw, drag the box to move it, drag a corner
 * to resize. Without it the boxes are only shown (photos from the app keep the boxes the app found).
 */
export function BoxEditor({ src, box, onChange, others = [] }: { src: string; box?: Box | null; onChange?: (b: Box | null) => void; others?: PhotoItem[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: 'draw' | 'move' | 'corner'; start: [number, number]; origin: Box | null; corner?: number } | null>(null);
  const editable = !!onChange;

  const point = (e: React.PointerEvent): [number, number] => {
    const r = wrap.current!.getBoundingClientRect();
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
  };
  const norm = (a: [number, number], b: [number, number]): Box => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];

  function down(e: React.PointerEvent, mode: 'draw' | 'move' | 'corner', corner?: number) {
    if (!editable) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    wrap.current?.setPointerCapture?.(e.pointerId);
    drag.current = { mode, start: point(e), origin: box ?? null, corner };
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !onChange) return;
    const p = point(e);
    if (d.mode === 'draw') onChange(norm(d.start, p));
    else if (d.mode === 'move' && d.origin) {
      const [dx, dy] = [p[0] - d.start[0], p[1] - d.start[1]];
      const w = d.origin[2] - d.origin[0], h = d.origin[3] - d.origin[1];
      const x1 = Math.min(1 - w, Math.max(0, d.origin[0] + dx)), y1 = Math.min(1 - h, Math.max(0, d.origin[1] + dy));
      onChange([x1, y1, x1 + w, y1 + h]);
    } else if (d.mode === 'corner' && d.origin) {
      const o = d.origin;
      // The corner opposite to the one being dragged stays where it is.
      const fixed: [number, number] = [d.corner === 0 || d.corner === 2 ? o[2] : o[0], d.corner === 0 || d.corner === 1 ? o[3] : o[1]];
      onChange(norm(fixed, p));
    }
  }
  function up() { drag.current = null; }

  const corners: [number, number][] = box ? [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]] : [];
  return (
    <div ref={wrap} className="relative inline-block select-none touch-none max-w-full" onPointerDown={(e) => down(e, 'draw')} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="The photo" draggable={false} className="block max-h-[62vh] max-w-full rounded-2xl" />
      {others.map((o, i) => (
        <div key={i} className="absolute border-2 pointer-events-none" style={{ borderColor: CLASS_COLORS[o.cls], left: `${o.box[0] * 100}%`, top: `${o.box[1] * 100}%`, width: `${(o.box[2] - o.box[0]) * 100}%`, height: `${(o.box[3] - o.box[1]) * 100}%` }} />
      ))}
      {box && (
        <>
          <div className={`absolute border-2 border-primary bg-primary/10 ${editable ? 'cursor-move' : 'pointer-events-none'}`} style={{ left: `${box[0] * 100}%`, top: `${box[1] * 100}%`, width: `${(box[2] - box[0]) * 100}%`, height: `${(box[3] - box[1]) * 100}%` }}
            onPointerDown={(e) => down(e, 'move')} />
          {editable && corners.map(([x, y], i) => (
            <div key={i} className="absolute h-3.5 w-3.5 -ml-[7px] -mt-[7px] rounded-full bg-white border-2 border-primary cursor-nwse-resize"
              style={{ left: `${x * 100}%`, top: `${y * 100}%` }} onPointerDown={(e) => down(e, 'corner', i)} />
          ))}
        </>
      )}
    </div>
  );
}
