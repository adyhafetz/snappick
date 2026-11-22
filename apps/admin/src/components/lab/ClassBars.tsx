import { CLASSES, CLASS_NAMES } from '@/lib/lab/classes';

/** Items per class as small horizontal bars. */
export function ClassBars({ boxes }: { boxes: Record<string, number> }) {
  const max = Math.max(1, ...CLASSES.map((c) => boxes[c] ?? 0));
  return (
    <div className="space-y-1.5">
      {CLASSES.map((c) => (
        <div key={c} className="flex items-center gap-2 text-xs">
          <span className="w-32 text-muted-foreground">{CLASS_NAMES[c]}</span>
          <div className="flex-1 h-2 rounded-full bg-secondary overflow-hidden">
            <div className="h-full bg-primary rounded-full" style={{ width: `${((boxes[c] ?? 0) / max) * 100}%` }} />
          </div>
          <span className="w-12 text-right font-bold tabular-nums">{(boxes[c] ?? 0).toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
}
