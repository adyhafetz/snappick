'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CsvButton, ErrorNote, Figure, Panel, Table } from './Parts';
import { STATUS_LABEL, testCasesCsv, testSummary, type TestCase, type TestStatus } from '@/lib/evaluation';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

const STATUS_STYLE: Record<TestStatus, string> = {
  not_run: 'bg-secondary text-muted-foreground',
  pass: 'bg-emerald-500/10 text-emerald-700',
  fail: 'bg-rose-500/10 text-rose-700',
  blocked: 'bg-amber-500/10 text-amber-700',
};

const EMPTY: TestCase = { id: '', module: '', title: '', steps: '', input: '', expected: '', actual: '', status: 'not_run', tested_on: null, tester: null, sort: 1000 };

/** The black-box test plan and its latest results (table test_cases, admins only). */
export function TestsTab() {
  const [rows, setRows] = useState<TestCase[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | TestStatus>('all');
  const [editing, setEditing] = useState<{ row: TestCase; isNew: boolean } | null>(null);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from('test_cases').select('id,module,title,steps,input,expected,actual,status,tested_on,tester,sort').order('sort').order('id');
    if (e) setError(e.message);
    else setRows(data as TestCase[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (error && !rows) return <ErrorNote>{error}</ErrorNote>;
  if (!rows) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const s = testSummary(rows);
  const shown = rows.filter((r) => filter === 'all' || r.status === filter);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Figure label="Test cases" value={s.total} />
        <Figure label="Passed" value={s.pass} />
        <Figure label="Failed" value={s.fail} />
        <Figure label="Not run or blocked" value={s.notRun + s.blocked} />
        <Figure label="Pass rate" value={s.passRate === null ? '–' : `${Math.round(s.passRate * 100)}%`} note="of passed and failed" />
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Panel
        title="Test cases"
        action={
          <div className="flex flex-wrap gap-2">
            <select aria-label="Show" value={filter} onChange={(e) => setFilter(e.target.value as 'all' | TestStatus)} className="h-10 rounded-xl border border-border bg-white px-3 text-sm">
              <option value="all">All statuses</option>
              {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <CsvButton name="snappick-black-box-tests" build={() => testCasesCsv(rows)} />
            <Button onClick={() => setEditing({ row: EMPTY, isNew: true })} className="rounded-xl font-bold">
              <Plus size={14} className="mr-2" />
              Add case
            </Button>
          </div>
        }
      >
        <Table
          head={['ID', 'Module', 'Test case', 'Expected result', 'Result', 'Tested']}
          rows={shown.map((r) => [
            <button key="id" type="button" onClick={() => setEditing({ row: r, isNew: false })} className="whitespace-nowrap font-bold text-primary hover:underline">{r.id}</button>,
            r.module,
            r.title,
            r.expected,
            <span key="s" className={cn('whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', STATUS_STYLE[r.status])}>{STATUS_LABEL[r.status]}</span>,
            r.tested_on ?? '–',
          ])}
        />
      </Panel>
      {editing && <Editor {...editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); await load(); }} />}
    </div>
  );
}

function Editor({ row, isNew, onClose, onSaved }: { row: TestCase; isNew: boolean; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState(row);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof TestCase>(k: K, value: TestCase[K]) => setV((x) => ({ ...x, [k]: value }));

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  /** A result without a date gets today's (local) date. */
  function setStatus(status: TestStatus) {
    const today = new Date().toLocaleDateString('en-CA');
    setV((x) => ({ ...x, status, tested_on: status === 'not_run' ? null : x.tested_on ?? today }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const record = { ...v, id: v.id.trim().toUpperCase(), tester: v.tester?.trim() || null, tested_on: v.tested_on || null, updated_at: new Date().toISOString() };
    const q = isNew ? supabase.from('test_cases').insert(record) : supabase.from('test_cases').update(record).eq('id', row.id);
    const { error: err } = await q;
    setBusy(false);
    if (err) setError(err.code === '23505' ? 'That ID is already used.' : err.code === '23514' ? 'Use an ID like APP-17 (letters, a dash, two or three digits).' : err.message);
    else onSaved();
  }

  async function remove() {
    if (!window.confirm(`Delete test case ${row.id}? This cannot be undone.`)) return;
    setBusy(true);
    const { error: err } = await supabase.from('test_cases').delete().eq('id', row.id);
    setBusy(false);
    if (err) setError(err.message);
    else onSaved();
  }

  const area = (k: 'steps' | 'input' | 'expected' | 'actual', text: string, required = false) => (
    <label className="block text-xs font-bold text-muted-foreground">
      {text}
      <textarea value={v[k]} required={required} onChange={(e) => set(k, e.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-border bg-white p-3 text-sm font-medium text-foreground" />
    </label>
  );

  // In the body: a fixed layer inside the animated page would be placed relative to the page, not the window.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
      <form onSubmit={save} role="dialog" aria-modal="true" aria-label={isNew ? 'New test case' : `Test case ${row.id}`} className="max-h-full w-full max-w-xl space-y-3 overflow-y-auto rounded-3xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black">{isNew ? 'New test case' : row.id}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-xl p-2 text-muted-foreground hover:bg-secondary"><X size={16} /></button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-bold text-muted-foreground">ID<Input className="mt-1" value={v.id} required disabled={!isNew} placeholder="APP-17" onChange={(e) => set('id', e.target.value)} /></label>
          <label className="text-xs font-bold text-muted-foreground">Module<Input className="mt-1" value={v.module} required onChange={(e) => set('module', e.target.value)} /></label>
        </div>
        <label className="block text-xs font-bold text-muted-foreground">Test case<Input className="mt-1" value={v.title} required onChange={(e) => set('title', e.target.value)} /></label>
        {area('steps', 'Steps')}
        {area('input', 'Input')}
        {area('expected', 'Expected result', true)}
        {area('actual', 'Actual result')}
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-bold text-muted-foreground">
            Result
            <select value={v.status} onChange={(e) => setStatus(e.target.value as TestStatus)} className="mt-1 h-10 w-full rounded-xl border border-border bg-white px-3 text-sm text-foreground">
              {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-muted-foreground">Tested on<Input className="mt-1" type="date" value={v.tested_on ?? ''} onChange={(e) => set('tested_on', e.target.value || null)} /></label>
          <label className="text-xs font-bold text-muted-foreground">Tester<Input className="mt-1" value={v.tester ?? ''} maxLength={40} onChange={(e) => set('tester', e.target.value)} /></label>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex items-center justify-between pt-2">
          {isNew ? <span /> : (
            <Button type="button" variant="outline" onClick={remove} disabled={busy} className="rounded-xl text-destructive">
              <Trash2 size={14} className="mr-2" />
              Delete
            </Button>
          )}
          <Button type="submit" disabled={busy} className="rounded-xl font-bold">{busy ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
