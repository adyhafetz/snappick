'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CsvButton } from './Parts';
import { ROLE_LABEL, ROLES, type Role, type UatResponse } from '@/lib/evaluation';
import { supabase } from '@/lib/supabase';

/** The feedback form's answers (table uat_responses, admins only), shared by the UAT and SUS tabs, filtered by role. */
export function useResponses() {
  const [rows, setRows] = useState<UatResponse[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<'all' | Role>('all');

  const load = useCallback(async () => {
    setError(null);
    const { data, error: e } = await supabase.from('uat_responses').select('*').order('created_at', { ascending: false });
    if (e) setError(e.message);
    else setRows(data as UatResponse[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const shown = rows?.filter((r) => role === 'all' || r.role === role) ?? null;
  return { rows, shown, role, setRole, load, error, setError };
}

export function Toolbar({ data, name, csv }: { data: ReturnType<typeof useResponses>; name: string; csv: (rows: UatResponse[]) => string }) {
  const shown = data.shown ?? [];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Role" value={data.role} onChange={(e) => data.setRole(e.target.value as 'all' | Role)} className="h-10 rounded-xl border border-border bg-white px-3 text-sm">
        <option value="all">All roles</option>
        {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
      </select>
      <Button variant="outline" onClick={() => void data.load()} className="rounded-xl"><RefreshCw size={14} className="mr-2" />Refresh</Button>
      <CsvButton name={name} build={() => csv(shown)} disabled={shown.length === 0} />
    </div>
  );
}

export function NoResponses() {
  return <p className="rounded-3xl border border-dashed border-border bg-white p-8 text-center text-sm text-muted-foreground">No responses yet. Participants answer at /feedback on the website.</p>;
}
