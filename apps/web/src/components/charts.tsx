'use client';

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useLang } from '@/i18n/client';
import { DASHBOARD } from '@/content/dashboard';

const SO_FAR = / \((so far|setakat ini)\)/;

export function MonthlyChart({ data }: { data: { label: string; completed: number | null }[] }) {
  const t = DASHBOARD[useLang()];
  if (data.length === 0) return <Empty />;
  const inProgress = data.some((d) => SO_FAR.test(d.label));
  return (
    <>
    <div className="h-64 w-full" role="img" aria-label={`${t.chartAria}: ${data.map((d) => `${d.label} ${d.completed ?? t.notEnough}`).join(', ')}`}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="fillPrimary" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#19806d" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#19806d" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#d9e2dc" strokeDasharray="3 3" vertical={false} />
          {/* Show every month: the automatic spacing hid some labels (October vanished). The year is dropped to keep them short. */}
          <XAxis dataKey="label" interval={data.length <= 12 ? 0 : 'preserveStartEnd'} tickFormatter={(v: string) => v.replace(/ 20\d\d/, '').replace(SO_FAR, '*')} tick={{ fill: '#5b7072', fontSize: 12 }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fill: '#5b7072', fontSize: 12 }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            formatter={(v: number | string) => [v, t.completedWord]}
            contentStyle={{ borderRadius: 12, border: '1px solid #d9e2dc', fontSize: 13 }}
          />
          <Area type="monotone" dataKey="completed" stroke="#19806d" strokeWidth={2.5} fill="url(#fillPrimary)" connectNulls={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
    {inProgress && <p className="mt-1 text-xs text-ink/60">{t.inProgressNote}</p>}
    </>
  );
}

export interface BarItem {
  key: string;
  label: string;
  value: number | null;
  note?: string;
  tone?: 'primary' | 'amber';
}

const TONE = { primary: 'bg-primary', amber: 'bg-brandAmber' } as const;

/** Horizontal bars with direct labels (no legend). A null value means the figure is hidden (fewer than 5 households). */
export function BarList({ items, unit = '', onSelect, selected }: { items: BarItem[]; unit?: string; onSelect?: (key: string) => void; selected?: string }) {
  const lang = useLang();
  const t = DASHBOARD[lang];
  const max = Math.max(1, ...items.map((i) => i.value ?? 0));
  if (items.length === 0) return <Empty />;
  return (
    <ul className="space-y-2.5">
      {items.map((i) => {
        const inner = (
          <>
            <span className="w-28 shrink-0 truncate text-left text-sm">{i.label}</span>
            <span className="relative h-3 flex-1 overflow-hidden rounded-full bg-muted">
              {i.value !== null && (
                <span className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-brand ${TONE[i.tone ?? 'primary']}`} style={{ width: `${Math.max(2, (i.value / max) * 100)}%` }} />
              )}
            </span>
            <span className="min-w-[5.5rem] shrink-0 whitespace-nowrap text-right text-sm tabular-nums text-ink">
              {i.value === null ? <span className="text-xs text-muted-foreground">{t.notEnough}</span> : `${i.value.toLocaleString(lang === 'ms' ? 'ms-MY' : 'en-GB')}${unit}`}
              {i.note && i.value !== null && <span className="ml-1 text-xs text-muted-foreground">{i.note}</span>}
            </span>
          </>
        );
        return (
          <li key={i.key}>
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(i.key)}
                aria-pressed={selected === i.key}
                className={`flex w-full items-center gap-3 rounded-xl px-2 py-1 hover:bg-secondary ${selected === i.key ? 'bg-secondary' : ''}`}
              >
                {inner}
              </button>
            ) : (
              <div className="flex items-center gap-3 px-2 py-1">{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Empty() {
  const t = DASHBOARD[useLang()];
  return <p className="py-10 text-center text-sm text-muted-foreground">{t.noData}</p>;
}
