'use client';

import { useRef } from 'react';
import { CLASS_NAMES } from '@/lib/lab/classes';
import { CLASS_COLORS } from '@/lib/lab/preprocess';
import { MIN_BOX_SIDE, type Box, type PhotoItem } from '@/lib/lab/own-photos';

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const MIN = MIN_BOX_SIDE;
/** The dragged corner, kept at least MIN away from the fixed one (resizing may never make a box the approve step would refuse). */
const away = (fixed: number, v: number) => (Math.abs(v - fixed) >= MIN ? v : fixed + MIN <= 1 && (v >= fixed || fixed - MIN < 0) ? fixed + MIN : fixed - MIN);

type Drag = { mode: 'draw' | 'move' | 'corner'; index: number; start: [number, number]; base: PhotoItem[]; corner?: number };

/**
 * A photo with all its boxes, each tagged with its class. With onChange you can draw as many boxes as you like (drag anywhere on the
 * photo, even inside another box), select a box by clicking inside it, move it by dragging its tag and resize it by dragging a corner.
 * Without onChange the boxes are only shown.
 */
export function BoxEditor({ src, items, sel = null, defaultCls = 'plastic', maxHeight, onChange, ghosts }: {
  src: string;
  items: PhotoItem[];
  sel?: number | null;
  defaultCls?: PhotoItem['cls'];
  maxHeight?: number;
  onChange?: (items: PhotoItem[], sel: number | null) => void;
  /** Dashed outlines that are only shown (the box under review, an AI draft); they are not part of the items. */
  ghosts?: { box: Box; label: string; color: string }[];
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const editable = !!onChange;

  const point = (e: React.PointerEvent): [number, number] => {
    const r = wrap.current!.getBoundingClientRect();
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
  };
  const norm = (a: [number, number], b: [number, number]): Box => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
  const replace = (base: PhotoItem[], i: number, box: Box) => base.map((it, k) => (k === i ? { ...it, box } : it));

  function start(e: React.PointerEvent, mode: Drag['mode'], index: number, corner?: number) {
    if (!editable) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    wrap.current?.setPointerCapture?.(e.pointerId);
    const p = point(e);
    if (mode === 'draw') {
      // A new box starts as a point; it is kept only if it is dragged out to a sensible size.
      const base = [...items, { cls: defaultCls, box: [p[0], p[1], p[0], p[1]] as Box }];
      drag.current = { mode, index: base.length - 1, start: p, base };
      onChange!(base, base.length - 1);
    } else {
      drag.current = { mode, index, start: p, base: items, corner };
      onChange!(items, index);
    }
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !onChange) return;
    const p = point(e);
    const origin = d.base[d.index].box;
    if (d.mode === 'draw') onChange(replace(d.base, d.index, norm(d.start, p)), d.index);
    else if (d.mode === 'move') {
      const [dx, dy] = [p[0] - d.start[0], p[1] - d.start[1]];
      const w = origin[2] - origin[0], h = origin[3] - origin[1];
      const x1 = Math.min(1 - w, Math.max(0, origin[0] + dx)), y1 = Math.min(1 - h, Math.max(0, origin[1] + dy));
      onChange(replace(d.base, d.index, [x1, y1, x1 + w, y1 + h]), d.index);
    } else {
      // The corner opposite to the one being dragged stays where it is.
      const fixed: [number, number] = [d.corner === 0 || d.corner === 2 ? origin[2] : origin[0], d.corner === 0 || d.corner === 1 ? origin[3] : origin[1]];
      onChange(replace(d.base, d.index, norm(fixed, [away(fixed[0], p[0]), away(fixed[1], p[1])])), d.index);
    }
  }
  function up() {
    const d = drag.current;
    drag.current = null;
    if (!d || !onChange || d.mode !== 'draw') return;
    // Too small to be a box: it was a click. It selects the smallest box under the click, or clears the selection.
    const cur = items[d.index]?.box;
    if (cur && (cur[2] - cur[0] < MIN || cur[3] - cur[1] < MIN)) {
      const rest = items.filter((_, k) => k !== d.index);
      const [x, y] = d.start;
      let hit: number | null = null;
      let best = Infinity;
      rest.forEach((it, k) => {
        const [a, b, c, e] = it.box;
        const area = (c - a) * (e - b);
        if (x >= a && x <= c && y >= b && y <= e && area < best) { best = area; hit = k; }
      });
      onChange(rest, hit);
    }
  }

  const box = sel !== null ? items[sel]?.box : null;
  const corners: [number, number][] = box ? [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]] : [];
  return (
    <div ref={wrap} className="relative inline-block select-none touch-none max-w-full leading-none" onPointerDown={(e) => start(e, 'draw', -1)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="The photo" draggable={false} style={maxHeight ? { maxHeight } : undefined} className="block max-w-full rounded-xl" />
      {ghosts?.map((g, i) => (
        <div key={`g${i}`} className="absolute pointer-events-none"
          style={{ left: `${g.box[0] * 100}%`, top: `${g.box[1] * 100}%`, width: `${(g.box[2] - g.box[0]) * 100}%`, height: `${(g.box[3] - g.box[1]) * 100}%`, border: `3px dashed ${g.color}` }}>
          <span className="absolute left-0 bottom-full max-w-full truncate px-1 py-0.5 text-[10px] font-bold text-black leading-none rounded-t" style={{ background: g.color }}>{g.label}</span>
        </div>
      ))}
      {items.map((it, i) => {
        const color = CLASS_COLORS[it.cls];
        const selected = i === sel;
        return (
          <div key={i} className="absolute pointer-events-none"
            style={{ left: `${it.box[0] * 100}%`, top: `${it.box[1] * 100}%`, width: `${(it.box[2] - it.box[0]) * 100}%`, height: `${(it.box[3] - it.box[1]) * 100}%`, border: `${selected ? 3 : 2}px solid ${color}`, background: selected ? `${color}22` : 'transparent' }}>
            <span title={editable ? 'Drag to move' : undefined} onPointerDown={(e) => start(e, 'move', i)}
              className={`absolute left-0 top-0 max-w-full truncate px-1.5 py-1 text-[10px] font-bold text-white leading-none rounded-br ${editable ? 'pointer-events-auto cursor-move' : ''}`} style={{ background: color }}>{CLASS_NAMES[it.cls] ?? it.cls}</span>
          </div>
        );
      })}
      {editable && corners.map(([x, y], i) => (
        <div key={i} className="absolute h-3.5 w-3.5 -ml-[7px] -mt-[7px] rounded-full bg-white border-2 border-primary cursor-nwse-resize"
          style={{ left: `${x * 100}%`, top: `${y * 100}%` }} onPointerDown={(e) => start(e, 'corner', sel!, i)} />
      ))}
    </div>
  );
}
