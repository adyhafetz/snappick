'use client';

import { ErrorNote, Figure, Panel, Table } from './Parts';
import { NoResponses, Toolbar, useResponses } from './Responses';
import { ROLE_LABEL, susCsv, susItemSummary, susReading, susScore, susSpread, type Spread } from '@/lib/evaluation';

const one = (v: number | null | undefined) => (typeof v === 'number' ? v.toFixed(1) : '–');
const susNote = (s: Spread | null) => (s ? `${susReading(s.mean)} · n=${s.n}, median ${one(s.median)}, range ${one(s.min)}–${one(s.max)}${s.sd === null ? '' : `, SD ${one(s.sd)}`}` : 'No answers yet');

/** System Usability Scale: the scores for the app and the dashboard, per statement and per participant. */
export function SusTab() {
  const data = useResponses();
  const { rows, shown, error } = data;

  if (error && !rows) return <ErrorNote>{error}</ErrorNote>;
  if (!shown) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const app = susSpread(shown, 'sus_app'), dash = susSpread(shown, 'sus_dashboard');

  return (
    <div className="space-y-5">
      <Toolbar data={data} name="snappick-sus" csv={susCsv} />
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid gap-3 md:grid-cols-2">
        <Figure label="Mean SUS, mobile app" value={one(app?.mean)} note={susNote(app)} />
        <Figure label="Mean SUS, dashboard" value={one(dash?.mean)} note={susNote(dash)} />
      </div>

      {shown.length === 0 ? (
        <NoResponses />
      ) : (
        <>
          <Panel title="Statements (mean answer, 1 to 5)">
            <Table
              head={['No.', 'Statement', 'App', 'Dashboard']}
              rows={susItemSummary(shown).map((s) => [s.no, s.text, one(s.app), one(s.dashboard)])}
            />
            <p className="mt-3 text-xs text-muted-foreground">Odd statements are positive (higher is better); even ones are negative (lower is better).</p>
          </Panel>
          <Panel title="Scores by participant (0 to 100)">
            <Table
              head={['Participant', 'Role', 'App answers', 'App score', 'Dashboard answers', 'Dashboard score']}
              rows={shown.map((r) => [
                <span key="p" className="font-bold">{r.participant_code}</span>,
                ROLE_LABEL[r.role],
                r.sus_app?.join(' ') ?? '–',
                one(susScore(r.sus_app)),
                r.sus_dashboard?.join(' ') ?? '–',
                one(susScore(r.sus_dashboard)),
              ])}
            />
          </Panel>
        </>
      )}
    </div>
  );
}
