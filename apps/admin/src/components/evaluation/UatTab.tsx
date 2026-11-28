'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CsvButton, ErrorNote, Figure, Panel, Table } from './Parts';
import { acceptanceSummary, GENDER_LABEL, genderCounts, ROLE_LABEL, ROLES, susReading, susScore, susSpread, taskSummary, uatCsv, type Role, type Spread, type UatResponse } from '@/lib/evaluation';
import { supabase } from '@/lib/supabase';

const one = (v: number | null | undefined) => (typeof v === 'number' ? v.toFixed(1) : '–');
const susNote = (s: Spread | null) => (s ? `${susReading(s.mean)} · n=${s.n}, median ${one(s.median)}, range ${one(s.min)}–${one(s.max)}${s.sd === null ? '' : `, SD ${one(s.sd)}`}` : 'No answers yet');

/** Answers from the website's feedback form (table uat_responses, admins only). */
export function UatTab() {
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

  async function remove(r: UatResponse) {
    if (!window.confirm(`Delete the response from ${r.participant_code}? This cannot be undone.`)) return;
    const { error: e } = await supabase.from('uat_responses').delete().eq('id', r.id);
    if (e) setError(e.message);
    else await load();
  }

  if (error && !rows) return <ErrorNote>{error}</ErrorNote>;
  if (!rows) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const shown = rows.filter((r) => role === 'all' || r.role === role);
  const app = susSpread(shown, 'sus_app'), dash = susSpread(shown, 'sus_dashboard');
  const tasks = taskSummary(shown), acceptance = acceptanceSummary(shown);
  const comments = shown.filter((r) => r.liked || r.improve);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value as 'all' | Role)} className="h-10 rounded-xl border border-border bg-white px-3 text-sm">
          <option value="all">All roles</option>
          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
        <Button variant="outline" onClick={() => void load()} className="rounded-xl"><RefreshCw size={14} className="mr-2" />Refresh</Button>
        <CsvButton name="snappick-uat-sus" build={() => uatCsv(shown)} disabled={shown.length === 0} />
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid gap-3 md:grid-cols-3">
        <Figure label="Responses" value={shown.length} note={`${ROLES.map((r) => `${ROLE_LABEL[r]} ${shown.filter((x) => x.role === r).length}`).join(' · ')}. ${genderCounts(shown).map(([g, n]) => `${g} ${n}`).join(' · ')}`} />
        <Figure label="Mean SUS, mobile app" value={one(app?.mean)} note={susNote(app)} />
        <Figure label="Mean SUS, dashboard" value={one(dash?.mean)} note={susNote(dash)} />
      </div>

      {shown.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-white p-8 text-center text-sm text-muted-foreground">No responses yet. Participants answer at /feedback on the website.</p>
      ) : (
        <>
          {tasks.length > 0 && (
            <Panel title="User acceptance tasks">
              <Table
                head={['ID', 'Task', 'Answers', 'Done', 'With help', 'Not done', 'Ease (1–5)']}
                rows={tasks.map((t) => [t.id, t.text, t.n, t.yes, t.help, t.no, one(t.ease)])}
              />
            </Panel>
          )}
          {acceptance.length > 0 && (
            <Panel title="Acceptance statements">
              <Table
                head={['ID', 'Statement', 'Answers', 'Mean (1–5)', 'Agree (4 or 5)']}
                rows={acceptance.map((a) => [a.id, a.text, a.n, one(a.mean), a.agree === null ? '–' : `${Math.round(a.agree * 100)}%`])}
              />
            </Panel>
          )}
          {comments.length > 0 && (
            <Panel title="Comments">
              <Table head={['Participant', 'Liked', 'Could improve']} rows={comments.map((r) => [r.participant_code, r.liked ?? '–', r.improve ?? '–'])} />
            </Panel>
          )}
          <Panel title="Responses">
            <Table
              head={['Participant', 'Submitted', 'Role', 'Gender', 'Phone', 'Language', 'SUS app', 'SUS dashboard', '']}
              rows={shown.map((r) => [
                <span key="p" className="font-bold">{r.participant_code}</span>,
                new Date(r.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }),
                ROLE_LABEL[r.role],
                r.gender ? GENDER_LABEL[r.gender] ?? r.gender : '–',
                r.device_model ?? '–',
                r.language === 'ms' ? 'Bahasa Melayu' : 'English',
                one(susScore(r.sus_app)),
                one(susScore(r.sus_dashboard)),
                <button key="d" type="button" onClick={() => void remove(r)} aria-label={`Delete ${r.participant_code}`} className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 size={14} /></button>,
              ])}
            />
          </Panel>
        </>
      )}
    </div>
  );
}
