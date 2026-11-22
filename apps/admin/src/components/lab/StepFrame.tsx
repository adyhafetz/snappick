'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { STEPS, stepFor } from '@/lib/lab/steps';
import { cn } from '@/lib/utils';

/** Wraps every detector page: the six-step ribbon, what to do at this step, the page, and Back and Next below it. */
export function StepFrame({ children }: { children: React.ReactNode }) {
  const step = stepFor(usePathname());
  if (!step) return <>{children}</>;
  const prev = STEPS[step.n - 2], next = STEPS[step.n];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <nav className="flex gap-1 overflow-x-auto" aria-label="Detector steps">
          {STEPS.map((s) => {
            const active = s.n === step.n, done = s.n < step.n;
            return (
              <Link key={s.href} href={s.href} aria-current={active ? 'step' : undefined}
                className={cn('h-9 pl-2 pr-3 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors',
                  active ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                <span className={cn('h-5 w-5 rounded-full text-[11px] flex items-center justify-center shrink-0',
                  active ? 'bg-primary text-white' : done ? 'bg-primary/20 text-primary' : 'bg-border text-muted-foreground')}>{s.n}</span>
                {s.label}
              </Link>
            );
          })}
        </nav>
        <p className="hidden lg:block text-xs font-bold text-muted-foreground">Step {step.n} of {STEPS.length} · {step.hint}</p>
      </div>
      {children}
      <div className="flex justify-between gap-3 border-t border-border pt-5">
        {prev ? (
          <Link href={prev.href} className="h-11 px-5 rounded-xl border border-border bg-white text-sm font-bold flex items-center gap-2 hover:border-primary/40">
            <ArrowLeft size={15} /> {prev.n}. {prev.label}
          </Link>
        ) : <span />}
        {next ? (
          <Link href={next.href} className="h-11 px-5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center gap-2">
            {next.n}. {next.label} <ArrowRight size={15} />
          </Link>
        ) : <span />}
      </div>
    </div>
  );
}
