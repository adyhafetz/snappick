/** The detector section is one loop of six steps. The menu ribbon, the step header and the Back/Next buttons all read this list. */
export interface LabStep { n: number; href: string; label: string; title: string; hint: string }

export const STEPS: LabStep[] = [
  { n: 1, href: '/data', label: 'Data', title: 'Data', hint: 'What photos do we have? Public datasets, your own photos and photos from the app, side by side. Fix what is missing before training.' },
  { n: 2, href: '/review', label: 'Review', title: 'Review', hint: 'Is the data right? Check label edits from people using the app, and fix mistakes the model flags in the datasets.' },
  { n: 3, href: '/recipe', label: 'Recipe', title: 'Recipe', hint: 'How will the model learn? Choose how training photos are randomly changed, see it on a real photo, and save it as a recipe.' },
  { n: 4, href: '/train', label: 'Train', title: 'Train', hint: 'Pick the models, photos and a recipe. Train one model, or several on exactly the same settings to see which is best.' },
  { n: 5, href: '/results', label: 'Compare', title: 'Compare', hint: 'Is it better? Compare runs on the same test photos, then go back and improve the data or the recipe.' },
  { n: 6, href: '/models', label: 'Release', title: 'Release', hint: 'Can it go to phones? Send a finished model to phones: test it, then set it live or roll back.' },
];

/** The step a page belongs to (null for a page that is not a step). */
export function stepFor(pathname: string): LabStep | null {
  return STEPS.find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`)) ?? null;
}
