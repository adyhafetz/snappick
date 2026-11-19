'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { STEPS, stepFor } from '@/lib/steps';

/** Wraps every page: "Step N of 5" with what to do there above it, and Back and Next below it. */
export function StepFrame({ children }: { children: React.ReactNode }) {
  const step = stepFor(usePathname());
  if (!step) return <>{children}</>;
  const prev = STEPS[step.n - 2], next = STEPS[step.n];
  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-secondary/60 px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <p className="text-xs font-black uppercase tracking-wide text-primary">Step {step.n} of {STEPS.length}</p>
        <p className="text-sm text-muted-foreground flex-1 min-w-[16rem]">{step.hint}</p>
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
