'use client';

import { DistrictMap } from './DistrictMap';
import { useLang } from '@/i18n/client';
import type { Snapshot } from '@/lib/snapshot';

/**
 * A window onto the community dashboard for the home page: its key figures and the real district map. The map is the
 * same component as on /dashboard, fed with the published snapshot; clicking a district does nothing here.
 */
export function DashboardPreview({ snapshot, figures }: { snapshot: Snapshot; figures: [string, string][] }) {
  const lang = useLang();
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white text-ink shadow-2xl ring-1 ring-white/20">
      <div className="flex items-center gap-2 border-b border-border bg-secondary px-4 py-3">
        <span className="h-3 w-3 rounded-full bg-[#e5735f]" />
        <span className="h-3 w-3 rounded-full bg-brandAmber" />
        <span className="h-3 w-3 rounded-full bg-primary" />
        <span className="ml-3 flex-1 truncate rounded-full bg-white px-4 py-1 text-xs text-ink/60">snappick · {lang === 'ms' ? 'Papan pemuka komuniti' : 'Community dashboard'}</span>
      </div>
      <div className="space-y-3 bg-background p-4 sm:p-5">
        <div className="grid grid-cols-3 gap-3">
          {figures.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-white p-3 ring-1 ring-border">
              <p className="truncate text-[11px] text-ink/60">{label}</p>
              <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
            </div>
          ))}
        </div>
        <DistrictMap snapshot={snapshot} period="all" selected="state" onSelect={() => undefined} />
      </div>
    </div>
  );
}
