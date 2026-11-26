'use client';

import { useState } from 'react';
import { chartRuns, defaultSlots, MAX_SERIES, ticks, toggleSlot, type ChartRun, type Slots } from '@/lib/lab/charts';
import { CLASSES, CLASS_NAMES } from '@/lib/lab/classes';
import type { ExperimentRow, TestPhotos } from '@/lib/lab/experiments';
import { cn } from '@/lib/utils';

/** Colour-blind-checked categorical colours (blue, orange, aqua, yellow) on a white surface. Numbers are always also shown. */
const COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100'];
const pct = (v: number | undefined) => (typeof v === 'number' ? `${(v * 100).toFixed(1)}%` : '–');

function Card({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-white border border-border p-5">
      <h2 className="text-sm font-black">{title}</h2>
      <p className="text-xs text-muted-foreground mt-0.5 mb-4">{note}</p>
      {children}
    </section>
  );
}

/** One bar per run, from zero, with its value at the end. */
function OverallBars({ runs }: { runs: ChartRun[] }) {
  const sorted = [...runs].sort((a, b) => b.overall - a.overall);
  return (
    <ul className="space-y-2">
      {sorted.map((r) => (
        <li key={r.name} className="grid grid-cols-[minmax(7rem,11rem)_1fr] items-center gap-3 text-xs">
          <span className="font-bold truncate" title={r.name}>{r.name}</span>
          <div className="flex items-center gap-2" title={`${r.name}: ${pct(r.overall)}`}>
            <div className="h-4 rounded-r bg-[#2a78d6]" style={{ width: `calc((100% - 3.5rem) * ${r.overall})` }} />
            <span className="font-bold tabular-nums">{pct(r.overall)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Accuracy against phone speed: higher is better, further left is faster. Every point is named. */
function SpeedScatter({ runs }: { runs: ChartRun[] }) {
  const points = runs.filter((r): r is ChartRun & { ms: number } => r.ms !== null);
  if (!points.length) return <p className="text-sm text-muted-foreground">No run here has a measured phone speed.</p>;
  const W = 640, H = 320, L = 52, R = 16, T = 12, B = 44;
  const xs = ticks([0, ...points.map((p) => p.ms)], 50);
  const ys = ticks(points.map((p) => p.overall * 100), 1);
  const x = (v: number) => L + ((v - xs[0]) / (xs[xs.length - 1] - xs[0])) * (W - L - R);
  const y = (v: number) => H - B - ((v - ys[0]) / (ys[ys.length - 1] - ys[0])) * (H - T - B);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-3xl" role="img" aria-label="Accuracy against phone speed for each run">
      {ys.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e7e6e2" />
          <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#6b6a65">{v}%</text>
        </g>
      ))}
      {xs.map((v) => <text key={v} x={x(v)} y={H - B + 18} textAnchor="middle" fontSize="12" fill="#6b6a65">{v}</text>)}
      <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" fontSize="12" fill="#52514e">Phone time per photo (ms), faster to the left</text>
      {points.map((p) => {
        const left = x(p.ms) > W * 0.65;
        return (
          <g key={p.name}>
            <title>{`${p.name}: ${pct(p.overall)}, ${Math.round(p.ms)} ms`}</title>
            <circle cx={x(p.ms)} cy={y(p.overall * 100)} r="14" fill="transparent" />
            <circle cx={x(p.ms)} cy={y(p.overall * 100)} r="6" fill="#2a78d6" stroke="#ffffff" strokeWidth="2" />
            <text x={x(p.ms) + (left ? -11 : 11)} y={y(p.overall * 100) + 4} textAnchor={left ? 'end' : 'start'} fontSize="12" fontWeight="700" fill="#0b0b0b">{p.name}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Up to four runs side by side for each material or dataset. */
function GroupedBars({ runs, groups, value }: { runs: ChartRun[]; groups: { id: string; label: string }[]; value: (r: ChartRun, id: string) => number | undefined }) {
  const [chosen, setChosen] = useState<Slots | null>(null);
  const slots = chosen ?? defaultSlots(runs.map((r) => r.name));
  const shown = runs.filter((r) => r.name in slots);
  const full = shown.length >= MAX_SERIES;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Runs shown">
        {runs.map((r) => {
          const on = r.name in slots;
          return (
            <button key={r.name} type="button" aria-pressed={on} disabled={!on && full} onClick={() => setChosen(toggleSlot(slots, r.name))}
              className={cn('h-8 px-3 rounded-xl border text-xs font-bold flex items-center gap-2 disabled:opacity-40', on ? 'border-primary/40 bg-secondary' : 'border-border bg-white text-muted-foreground')}>
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: on ? COLORS[slots[r.name]] : '#d6d5cf' }} />
              {r.name}
            </button>
          );
        })}
      </div>
      <div className="space-y-3">
        {groups.map((g) => (
          <div key={g.id} className="grid grid-cols-[minmax(7rem,11rem)_1fr] items-center gap-3 text-xs">
            <span className="font-bold">{g.label}</span>
            <div className="space-y-0.5">
              {shown.map((r) => {
                const v = value(r, g.id);
                return (
                  <div key={r.name} className="flex items-center gap-2" title={`${r.name}, ${g.label}: ${pct(v)}`}>
                    <div className="h-2.5 rounded-r" style={{ width: `calc((100% - 3.5rem) * ${v ?? 0})`, background: COLORS[slots[r.name]] }} />
                    <span className="text-[11px] tabular-nums text-muted-foreground">{pct(v)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The graphs of the Compare page. Only runs that were tested on comparable photos are drawn. */
export function CompareCharts({ rows, datasets }: { rows: (ExperimentRow & { testPhotos: TestPhotos | null })[]; datasets: { id: string; name: string }[] }) {
  const same = chartRuns(rows);
  const publicSame = chartRuns(rows, ['same', 'public-same']);
  if (!same.length) return null;
  const hidden = rows.filter((r) => r.result).length - same.length;
  const publicIds = datasets.filter((d) => publicSame.some((r) => r.testPhotos === 'same' && d.id in r.byDataset));
  return (
    <div className="space-y-5">
      <Card title="Overall accuracy" note={`mAP50, higher is better. Runs tested on the same photos.${hidden > 0 ? ` ${hidden} run${hidden === 1 ? '' : 's'} tested on other photos ${hidden === 1 ? 'is' : 'are'} only in the table.` : ''}`}>
        <OverallBars runs={same} />
      </Card>
      <Card title="Accuracy against speed" note="The best model is high and to the left. Speed is the best of the measured rounds on the test phone.">
        <SpeedScatter runs={same} />
      </Card>
      <Card title="Accuracy by material" note="mAP50 for each of the six labels. Pick up to four runs.">
        <GroupedBars runs={same} groups={CLASSES.map((c) => ({ id: c, label: CLASS_NAMES[c] }))} value={(r, id) => r.perClass[id]} />
      </Card>
      <Card title="Accuracy by dataset" note="mAP50 on each public test set. Retrains that also tested on SnapPick photos can be shown here. Pick up to four runs.">
        <GroupedBars runs={publicSame} groups={publicIds.map((d) => ({ id: d.id, label: d.name }))} value={(r, id) => r.byDataset[id]} />
      </Card>
    </div>
  );
}
