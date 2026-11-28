'use client';

import { Trash2 } from 'lucide-react';
import { ErrorNote, Figure, Panel, Table } from './Parts';
import { NoResponses, Toolbar, useResponses } from './Responses';
import { acceptanceSummary, GENDER_LABEL, genderCounts, ROLE_LABEL, ROLES, taskSummary, uatCsv, type UatResponse } from '@/lib/evaluation';
import { supabase } from '@/lib/supabase';

const one = (v: number | null | undefined) => (typeof v === 'number' ? v.toFixed(1) : '–');

/** User Acceptance Testing: tasks, acceptance statements and comments from the website's feedback form. */
export function UatTab() {
  const data = useResponses();
  const { rows, shown, load, error, setError } = data;

  async function remove(r: UatResponse) {
    if (!window.confirm(`Delete the response from ${r.participant_code}? Their UAT and SUS answers are both removed. This cannot be undone.`)) return;
    const { error: e } = await supabase.from('uat_responses').delete().eq('id', r.id);
    if (e) setError(e.message);
    else await load();
  }

  if (error && !rows) return <ErrorNote>{error}</ErrorNote>;
  if (!shown) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const tasks = taskSummary(shown), acceptance = acceptanceSummary(shown);
  const comments = shown.filter((r) => r.liked || r.improve);

  return (
    <div className="space-y-5">
      <Toolbar data={data} name="snappick-uat" csv={uatCsv} />
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid gap-3 md:grid-cols-3">
        <Figure label="Responses" value={shown.length} note={`${ROLES.map((r) => `${ROLE_LABEL[r]} ${shown.filter((x) => x.role === r).length}`).join(' · ')}. ${genderCounts(shown).map(([g, n]) => `${g} ${n}`).join(' · ')}`} />
      </div>

      {shown.length === 0 ? (
        <NoResponses />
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
              head={['Participant', 'Submitted', 'Role', 'Gender', 'Phone', 'Language', '']}
              rows={shown.map((r) => [
                <span key="p" className="font-bold">{r.participant_code}</span>,
                new Date(r.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }),
                ROLE_LABEL[r.role],
                r.gender ? GENDER_LABEL[r.gender] ?? r.gender : '–',
                r.device_model ?? '–',
                r.language === 'ms' ? 'Bahasa Melayu' : 'English',
                <button key="d" type="button" onClick={() => void remove(r)} aria-label={`Delete ${r.participant_code}`} className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 size={14} /></button>,
              ])}
            />
          </Panel>
        </>
      )}
    </div>
  );
}
