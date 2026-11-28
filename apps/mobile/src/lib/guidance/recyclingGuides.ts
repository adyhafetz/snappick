import { msg, tr } from '../i18n';
export type RecyclingGuideClass =
  | 'plastic'
  | 'glass'
  | 'metal'
  | 'paper'
  | 'food_waste'
  | 'general_waste';

export interface RecyclingPreparationStep {
  stepNumber: number;
  title: string;
  detail: string;
}

/**
 * What to do with one detector class after a scan. One guide per label in DETECTOR_LABELS (see detector/rules.ts,
 * which decides pickup eligibility; the notes here must not contradict it). The class's animation
 * (components/guidance/GuideScene.tsx with lib/guidance/<class>Timeline.ts) acts out the 3 steps in order.
 */
export interface RecyclingClassGuide {
  className: RecyclingGuideClass;
  displayName: string;
  shortName: string;
  /** What the detector puts in this class, in plain words. */
  includes: string;
  category: 'Recyclable' | 'Not for pickup';
  isRecyclable: boolean;
  quickSummary: string;
  steps: [RecyclingPreparationStep, RecyclingPreparationStep, RecyclingPreparationStep];
  /** What happens to it after collection (the last scene of the animation). */
  importantNote: string;
}

export const RECYCLING_GUIDES: Record<RecyclingGuideClass, RecyclingClassGuide> = {
  plastic: {
    className: 'plastic',
    displayName: msg('Plastic'),
    shortName: msg('Plastic'),
    includes: msg('Bottles, containers, cups, clean bags and film'),
    category: msg('Recyclable'),
    isRecyclable: true,
    quickSummary: msg('Empty, squash and bag it together'),
    steps: [
      { stepNumber: 1, title: msg('Empty it'), detail: msg('Pour out drinks and scrape out food. Caps can stay with the bottle.') },
      { stepNumber: 2, title: msg('Squash it'), detail: msg('Flatten bottles, tubs and cups to save space.') },
      { stepNumber: 3, title: msg('Bag it together'), detail: msg('Bottles, containers, cups and clean plastic bags go in the recycling bag.') },
    ],
    importantNote: msg('Bottles that held pesticide, motor oil or other chemicals are not accepted.'),
  },

  glass: {
    className: 'glass',
    displayName: msg('Glass'),
    shortName: msg('Glass'),
    includes: msg('Bottles and jars'),
    category: msg('Recyclable'),
    isRecyclable: true,
    quickSummary: msg('Lid off, empty, keep it whole and upright'),
    steps: [
      { stepNumber: 1, title: msg('Lid off, empty it'), detail: msg('Take off caps and lids (they go with their own material) and pour out drinks and sauce.') },
      { stepNumber: 2, title: msg('Keep it whole'), detail: msg('Never break bottles or jars. Broken glass is not accepted.') },
      { stepNumber: 3, title: msg('Stand it upright'), detail: msg('Put bottles and jars upright in a sturdy box or basin.') },
    ],
    importantNote: msg('Broken glass, mirrors, bulbs, ceramics and oven glass are not accepted.'),
  },

  metal: {
    className: 'metal',
    displayName: msg('Metal'),
    shortName: msg('Metal'),
    includes: msg('Drink cans, food tins and foil trays'),
    category: msg('Recyclable'),
    isRecyclable: true,
    quickSummary: msg('Empty, crush and bag it'),
    steps: [
      { stepNumber: 1, title: msg('Empty it'), detail: msg('Pour out drinks, soup and sauce from cans, tins and foil trays.') },
      { stepNumber: 2, title: msg('Crush it'), detail: msg('Squash cans and tins and scrunch foil to save space. Tuck sharp lids inside.') },
      { stepNumber: 3, title: msg('Bag it'), detail: msg('Cans, tins and foil go in the recycling bag together.') },
    ],
    importantNote: msg('Aerosol cans and chemical containers are not accepted for pickup.'),
  },

  paper: {
    className: 'paper',
    displayName: msg('Paper & cardboard'),
    shortName: msg('Paper'),
    includes: msg('Paper, newspaper, boxes and cardboard'),
    category: msg('Recyclable'),
    isRecyclable: true,
    quickSummary: msg('Keep it dry, fold boxes flat, stack it'),
    steps: [
      { stepNumber: 1, title: msg('Keep it dry and clean'), detail: msg('Newspaper, office paper and magazines must be dry. Wet or dirty paper goes to general waste.') },
      { stepNumber: 2, title: msg('Fold boxes flat'), detail: msg('Fold cardboard boxes completely flat.') },
      { stepNumber: 3, title: msg('Stack it'), detail: msg('Stack paper and flat cardboard in two separate, neat piles.') },
    ],
    importantNote: msg('Wet, mouldy or greasy paper and cardboard (like the bottom of a pizza box) go to general waste.'),
  },

  food_waste: {
    className: 'food_waste',
    displayName: msg('Food waste'),
    shortName: msg('Food waste'),
    includes: msg('Leftovers, peels, bones and other scraps'),
    category: msg('Not for pickup'),
    isRecyclable: false,
    quickSummary: msg('Collect scraps in a compost bag'),
    steps: [
      { stepNumber: 1, title: msg('Collect the scraps'), detail: msg('Peels, cores, bones, eggshells and leftovers, without any packaging.') },
      { stepNumber: 2, title: msg('Into the compost bag'), detail: msg('Drop them into a compost bag or bin, one kind after another.') },
      { stepNumber: 3, title: msg('Keep it apart'), detail: msg('Never mix food scraps with your recycling bag.') },
    ],
    importantNote: msg('Food waste is not collected for recycling pickup. Never mix it with dry recyclables.'),
  },

  general_waste: {
    className: 'general_waste',
    displayName: msg('General waste'),
    shortName: msg('General waste'),
    includes: msg('Dirty wrappers, tissues, nappies and mixed-material items'),
    category: msg('Not for pickup'),
    isRecyclable: false,
    quickSummary: msg('Bag it, tie it, into the council bin'),
    steps: [
      { stepNumber: 1, title: msg('Into a rubbish bag'), detail: msg('Dirty, wet or mixed-material items like tissues, snack packets and nappies go in a black rubbish bag.') },
      { stepNumber: 2, title: msg('Tie it'), detail: msg('Tie the bag tightly closed when it is full.') },
      { stepNumber: 3, title: msg('Into the council bin'), detail: msg('Put the tied bag in your council bin for the usual collection.') },
    ],
    importantNote: msg('Batteries, e-waste and chemicals are hazardous: take them to an approved drop-off point.'),
  },
};

export function getRecyclingGuide(className: string): RecyclingClassGuide {
  const normalized = className.toLowerCase().trim() as RecyclingGuideClass;
  return translated(RECYCLING_GUIDES[normalized in RECYCLING_GUIDES ? normalized : 'general_waste']);
}

/** The guide with its texts in the chosen language. */
function translated(g: RecyclingClassGuide): RecyclingClassGuide {
  return {
    ...g,
    displayName: tr(g.displayName),
    shortName: tr(g.shortName),
    includes: tr(g.includes),
    category: tr(g.category) as RecyclingClassGuide['category'],
    quickSummary: tr(g.quickSummary),
    steps: g.steps.map((s) => ({ ...s, title: tr(s.title), detail: tr(s.detail) })) as RecyclingClassGuide['steps'],
    importantNote: tr(g.importantNote),
  };
}
