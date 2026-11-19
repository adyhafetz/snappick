'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { STEPS, stepFor } from '@/lib/steps';
import { cn } from '@/lib/utils';

export function Nav() {
  const current = stepFor(usePathname());
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-white/90 backdrop-blur">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center gap-4 sm:gap-6">
        <Link href="/" className="flex items-center gap-2 font-black tracking-tight shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" className="h-6 w-6" />
          <span className="hidden sm:inline">Dataset Lab</span>
        </Link>
        <nav className="flex gap-1 overflow-x-auto" aria-label="Steps">
          {STEPS.map((s) => {
            const active = current?.n === s.n;
            const done = !!current && s.n < current.n;
            return (
              <Link
                key={s.href}
                href={s.href}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'h-9 pl-2 pr-3 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors',
                  active ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <span className={cn('h-5 w-5 rounded-full text-[11px] flex items-center justify-center shrink-0', active ? 'bg-primary text-white' : done ? 'bg-primary/20 text-primary' : 'bg-border text-muted-foreground')}>{s.n}</span>
                {s.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
