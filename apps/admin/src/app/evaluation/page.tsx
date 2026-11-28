'use client';

import { useState } from 'react';
import { ClipboardList, Gauge, Star, Users } from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { MlTab } from '@/components/evaluation/MlTab';
import { SusTab } from '@/components/evaluation/SusTab';
import { TestsTab } from '@/components/evaluation/TestsTab';
import { UatTab } from '@/components/evaluation/UatTab';
import { cn } from '@/lib/utils';

const TABS = [
  { id: 'ml', label: 'ML metrics', icon: Gauge, Panel: MlTab },
  { id: 'tests', label: 'Black-box tests', icon: ClipboardList, Panel: TestsTab },
  { id: 'uat', label: 'UAT', icon: Users, Panel: UatTab },
  { id: 'sus', label: 'SUS', icon: Star, Panel: SusTab },
] as const;

export default function EvaluationPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('ml');
  const Panel = TABS.find((t) => t.id === tab)!.Panel;
  return (
    <AdminShell>
      <div className="animate-appear space-y-5">
        <h1 className="text-2xl font-black tracking-tight">Evaluation</h1>
        <div role="tablist" aria-label="Evaluation" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn('flex h-10 items-center gap-2 rounded-2xl px-4 text-sm font-bold', tab === t.id ? 'bg-primary text-white' : 'bg-white text-muted-foreground border border-border/80 hover:text-foreground')}
            >
              <t.icon size={16} />
              {t.label}
            </button>
          ))}
        </div>
        <Panel />
      </div>
    </AdminShell>
  );
}
