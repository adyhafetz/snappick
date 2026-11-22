/** The detector section is one loop of six steps. The menu ribbon, the step header and the Back/Next buttons all read this list. */
export interface LabStep { n: number; href: string; label: string; title: string; hint: string }

export const STEPS: LabStep[] = [
  { n: 1, href: '/data', label: 'Data', title: 'Data', hint: 'Your datasets' },
  { n: 2, href: '/review', label: 'Review', title: 'Review', hint: 'Approve new photos' },
  { n: 3, href: '/recipe', label: 'Recipe', title: 'Recipe', hint: 'How photos are changed while training' },
  { n: 4, href: '/train', label: 'Train', title: 'Train', hint: 'Start training' },
  { n: 5, href: '/results', label: 'Compare', title: 'Compare', hint: 'Compare the models' },
  { n: 6, href: '/models', label: 'Release', title: 'Release', hint: 'Put a model on phones' },
];

/** The step a page belongs to (null for a page that is not a step). */
export function stepFor(pathname: string): LabStep | null {
  return STEPS.find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`)) ?? null;
}
