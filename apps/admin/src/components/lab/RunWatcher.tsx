'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';

interface RunLite { name: string; state: string; startedAt: number; fetched: boolean; platform?: string }

const isRunning = (r: RunLite) => ['queued', 'running', 'unknown'].includes(r.state) || (r.state === 'complete' && !r.fetched);

/**
 * Keeps training moving while the person looks at other detector pages: asking for the runs makes the server check
 * Kaggle, download finished results and start the next waiting run of a comparison group. Shows a thin banner while
 * something trains. It stops asking when nothing is running or waiting.
 */
export function RunWatcher() {
  const pathname = usePathname();
  const [runs, setRuns] = useState<RunLite[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      let active = false;
      try {
        const r = await fetch('/api/lab/train', { cache: 'no-store' });
        if (r.ok) {
          const body = (await r.json()) as { runs?: RunLite[] };
          if (!stop) setRuns(body.runs ?? []);
          active = (body.runs ?? []).some((x) => x.state === 'waiting' || isRunning(x));
        }
      } catch {
        // keep the last known runs
      }
      if (!stop && active) timer = setTimeout(tick, 60_000);
    }
    void tick();
    // A run started on the Train page: poll again even if the watcher had gone idle.
    const restart = () => { clearTimeout(timer); void tick(); };
    window.addEventListener('lab-runs-changed', restart);
    const clock = setInterval(() => setNow(Date.now()), 30_000);
    return () => { stop = true; clearTimeout(timer); clearInterval(clock); window.removeEventListener('lab-runs-changed', restart); };
  }, [pathname]);

  const running = runs.find(isRunning);
  const waiting = runs.filter((r) => r.state === 'waiting').length;
  if (!running && !waiting) return null;
  if (pathname === '/train') return null;
  const minutes = running ? Math.max(0, Math.floor((now - running.startedAt) / 60000)) : 0;
  return (
    <Link href="/train" className="mb-4 flex items-center gap-2 rounded-2xl border border-primary/20 bg-primary/10 px-4 py-2.5 text-xs font-bold text-primary">
      <Loader2 size={14} className="animate-spin shrink-0" />
      <span className="flex-1 truncate">
        {running ? `Training ${running.name} · ${minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`}` : 'Next run starting'}
        {waiting > 0 && ` · ${waiting} waiting`}
      </span>
      <span>Open</span>
    </Link>
  );
}
