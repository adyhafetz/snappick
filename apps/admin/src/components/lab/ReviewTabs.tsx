'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/review', label: 'New photos', hint: 'Photos we added and photos from app users, waiting for your OK' },
  { href: '/review/edits', label: 'App label edits', hint: 'Label changes people made while scanning' },
  { href: '/review/labels', label: 'Dataset labels', hint: 'Items the datasets or the model flag' },
];

/** The places data gets reviewed, one tab apart. */
export function ReviewTabs() {
  const pathname = usePathname();
  return (
    <div className="flex flex-wrap gap-2 mb-5" role="tablist" aria-label="Review">
      {TABS.map((t) => {
        const active = t.href === '/review' ? pathname === '/review' : pathname.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} role="tab" aria-selected={active}
            className={cn('rounded-2xl border px-4 py-2 transition-colors', active ? 'border-primary bg-primary/10' : 'border-border bg-white hover:border-primary/40')}>
            <p className={cn('text-sm font-bold', active ? 'text-primary' : 'text-foreground')}>{t.label}</p>
            <p className="text-xs text-muted-foreground">{t.hint}</p>
          </Link>
        );
      })}
    </div>
  );
}
