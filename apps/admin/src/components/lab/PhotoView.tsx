'use client';

import type { Box, ReviewItem } from '@/lib/lab/review';

const pct = (n: number) => `${(n * 100).toFixed(3)}%`;

function Rect({ box, className }: { box: Box; className: string }) {
  return (
    <div
      className={`absolute pointer-events-none ${className}`}
      style={{ left: pct(box.x1), top: pct(box.y1), width: pct(box.x2 - box.x1), height: pct(box.y2 - box.y1) }}
    />
  );
}

/** The whole photo: the box being judged (amber), the other labelled boxes (green), and MTA's centre crop. */
export function PhotoView({ item, className = 'max-h-[72vh]' }: { item: ReviewItem; className?: string }) {
  const c = item.crop;
  return (
    <div className="flex flex-1 items-center justify-center rounded-2xl bg-[#0f2a31] overflow-hidden">
    {/* The frame shrinks to the photo, so the percentage boxes below line up with it; tall photos fit the screen. */}
    <div className="relative">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.imageUrl} alt="Dataset photo" className={`block max-w-full w-auto h-auto select-none ${className}`} draggable={false} />
      {c && (
        <>
          {/* Outside the centre square is never seen by the model: dim it. */}
          <Rect box={{ x1: 0, y1: 0, x2: 1, y2: c.y1 }} className="bg-black/45" />
          <Rect box={{ x1: 0, y1: c.y2, x2: 1, y2: 1 }} className="bg-black/45" />
          <Rect box={{ x1: 0, y1: c.y1, x2: c.x1, y2: c.y2 }} className="bg-black/45" />
          <Rect box={{ x1: c.x2, y1: c.y1, x2: 1, y2: c.y2 }} className="bg-black/45" />
        </>
      )}
      {item.context.map((o, i) => (
        <div key={i}>
          <Rect box={o.box} className="border-2 border-emerald-400/90" />
          <span
            className="absolute pointer-events-none -translate-y-full px-1 text-[10px] font-bold bg-emerald-500 text-white rounded-sm"
            style={{ left: pct(o.box.x1), top: pct(o.box.y1) }}
          >
            {o.label}
          </span>
        </div>
      ))}
      <Rect box={item.target} className="border-[3px] border-amber-400" />
    </div>
    </div>
  );
}

/** A close-up of the judged box with some margin, for small items. */
export function CloseUp({ item, className = 'w-full' }: { item: ReviewItem; className?: string }) {
  const { x1, y1, x2, y2 } = item.target;
  const w = x2 - x1, h = y2 - y1;
  const pad = Math.max(w, h) * 0.35;
  const side = Math.min(1, Math.max(w, h) + 2 * pad);
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
  const left = Math.min(Math.max(cx - side / 2, 0), 1 - side);
  const top = Math.min(Math.max(cy - side / 2, 0), 1 - side);
  // Note: for non-square photos this view keeps the photo's aspect ratio inside a square frame.
  return (
    <div className={`relative aspect-square shrink-0 overflow-hidden rounded-2xl bg-[#0f2a31] ${className}`}>
      <div
        className="absolute inset-0 bg-no-repeat"
        style={{
          backgroundImage: `url("${item.imageUrl}")`,
          backgroundSize: `${100 / side}% ${100 / side}%`,
          backgroundPosition: `${side >= 1 ? 0 : (left / (1 - side)) * 100}% ${side >= 1 ? 0 : (top / (1 - side)) * 100}%`,
        }}
      />
      <Rect
        box={{ x1: (x1 - left) / side, y1: (y1 - top) / side, x2: (x2 - left) / side, y2: (y2 - top) / side }}
        className="border-[3px] border-amber-400"
      />
    </div>
  );
}
