/** The lab is one flow of five steps; the menu, the step header and the Back/Next buttons all read this list. */
export interface LabStep { n: number; href: string; label: string; title: string; hint: string }

export const STEPS: LabStep[] = [
  { n: 1, href: '/', label: 'Datasets', title: 'Datasets', hint: 'Get your photos in place and see what is ready to train.' },
  { n: 2, href: '/label', label: 'Label', title: 'Label', hint: 'Answer what the data asks: which class is it, or skip the photo. Fix mistakes the model flags.' },
  { n: 3, href: '/preprocess', label: 'Preprocess', title: 'Preprocess', hint: 'Choose how photos are prepared and augmented, see it on a real photo, and save it as a pipeline.' },
  { n: 4, href: '/train', label: 'Train', title: 'Train', hint: 'Pick a model, a pipeline and the datasets, then train on Kaggle or Colab.' },
  { n: 5, href: '/results', label: 'Results', title: 'Results', hint: 'Compare runs on the same test photos, then go back to step 2 or 3 and improve.' },
];

/** The step a page belongs to (null for a page that is not a step). */
export function stepFor(pathname: string): LabStep | null {
  return STEPS.find((s) => (s.href === '/' ? pathname === '/' : pathname === s.href || pathname.startsWith(`${s.href}/`))) ?? null;
}
