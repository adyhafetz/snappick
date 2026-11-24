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
 * (components/guidance/GuideScene.tsx with lib/guidance/<class>Timeline.ts) acts out the 3 steps in order. `afterPickup` is kept in the data but the guide screen no longer shows it.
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
  afterPickup: string;
  importantNote: string;
  snapBotSuggestions: string[];
}

export const RECYCLING_GUIDES: Record<RecyclingGuideClass, RecyclingClassGuide> = {
  plastic: {
    className: 'plastic',
    displayName: 'Plastic',
    shortName: 'Plastic',
    includes: 'Bottles, containers, cups, clean bags and film',
    category: 'Recyclable',
    isRecyclable: true,
    quickSummary: 'Empty, squash and bag it together',
    steps: [
      { stepNumber: 1, title: 'Empty it', detail: 'Pour out drinks and scrape out food. Caps can stay with the bottle.' },
      { stepNumber: 2, title: 'Squash it', detail: 'Flatten bottles, tubs and cups to save space.' },
      { stepNumber: 3, title: 'Bag it together', detail: 'Bottles, containers, cups and clean plastic bags go in the recycling bag.' },
    ],
    afterPickup: 'Shredded into flakes and made into new bottles and containers.',
    importantNote: 'Bottles that held pesticide, motor oil or other chemicals are not accepted.',
    snapBotSuggestions: [
      'Should I leave bottle caps on or off?',
      'Can plastic food containers be recycled?',
      'Are thin plastic bags accepted?',
    ],
  },

  glass: {
    className: 'glass',
    displayName: 'Glass',
    shortName: 'Glass',
    includes: 'Bottles and jars',
    category: 'Recyclable',
    isRecyclable: true,
    quickSummary: 'Lid off, empty, keep it whole and upright',
    steps: [
      { stepNumber: 1, title: 'Lid off, empty it', detail: 'Take off caps and lids (they go with their own material) and pour out drinks and sauce.' },
      { stepNumber: 2, title: 'Keep it whole', detail: 'Never break bottles or jars. Broken glass is not accepted.' },
      { stepNumber: 3, title: 'Stand it upright', detail: 'Put bottles and jars upright in a sturdy box or basin.' },
    ],
    afterPickup: 'Crushed, melted and blown into new bottles and jars.',
    importantNote: 'Broken glass, mirrors, bulbs, ceramics and oven glass are not accepted.',
    snapBotSuggestions: [
      'What should I do with broken glass?',
      'Can drinking cups and ceramics be recycled with glass?',
      'Should I remove paper labels from glass jars?',
    ],
  },

  metal: {
    className: 'metal',
    displayName: 'Metal',
    shortName: 'Metal',
    includes: 'Drink cans, food tins and foil trays',
    category: 'Recyclable',
    isRecyclable: true,
    quickSummary: 'Empty, crush and bag it',
    steps: [
      { stepNumber: 1, title: 'Empty it', detail: 'Pour out drinks, soup and sauce from cans, tins and foil trays.' },
      { stepNumber: 2, title: 'Crush it', detail: 'Squash cans and tins and scrunch foil to save space. Tuck sharp lids inside.' },
      { stepNumber: 3, title: 'Bag it', detail: 'Cans, tins and foil go in the recycling bag together.' },
    ],
    afterPickup: 'Melted down and rolled into new cans.',
    importantNote: 'Aerosol cans and chemical containers are not accepted for pickup.',
    snapBotSuggestions: [
      'Can I recycle tin cans with sharp lids?',
      'Are aerosol spray cans recyclable here?',
      'Do I need to peel off the paper labels on cans?',
    ],
  },

  paper: {
    className: 'paper',
    displayName: 'Paper & cardboard',
    shortName: 'Paper',
    includes: 'Paper, newspaper, boxes and cardboard',
    category: 'Recyclable',
    isRecyclable: true,
    quickSummary: 'Keep it dry, fold boxes flat, stack it',
    steps: [
      { stepNumber: 1, title: 'Keep it dry and clean', detail: 'Newspaper, office paper and magazines must be dry. Wet or dirty paper goes to general waste.' },
      { stepNumber: 2, title: 'Fold boxes flat', detail: 'Fold cardboard boxes completely flat.' },
      { stepNumber: 3, title: 'Stack it', detail: 'Stack paper and flat cardboard in two separate, neat piles.' },
    ],
    afterPickup: 'Soaked into pulp and pressed into new paper and boxes.',
    importantNote: 'Wet, mouldy or greasy paper and cardboard (like the bottom of a pizza box) go to general waste.',
    snapBotSuggestions: [
      'Can I recycle greasy pizza boxes?',
      'Are thermal supermarket receipts recyclable?',
      'Do I need to remove all packaging tape from cardboard?',
    ],
  },

  food_waste: {
    className: 'food_waste',
    displayName: 'Food waste',
    shortName: 'Food waste',
    includes: 'Leftovers, peels, bones and other scraps',
    category: 'Not for pickup',
    isRecyclable: false,
    quickSummary: 'Collect scraps in a compost bag',
    steps: [
      { stepNumber: 1, title: 'Collect the scraps', detail: 'Peels, cores, bones, eggshells and leftovers, without any packaging.' },
      { stepNumber: 2, title: 'Into the compost bag', detail: 'Drop them into a compost bag or bin, one kind after another.' },
      { stepNumber: 3, title: 'Keep it apart', detail: 'Never mix food scraps with your recycling bag.' },
    ],
    afterPickup: 'Composted into soil that feeds new plants.',
    importantNote: 'Food waste is not collected for recycling pickup. Never mix it with dry recyclables.',
    snapBotSuggestions: [
      'Why cant food waste be placed in the recycling bag?',
      'How can I easily compost vegetable scraps at home?',
      'How to prevent odors from organic waste?',
    ],
  },

  general_waste: {
    className: 'general_waste',
    displayName: 'General waste',
    shortName: 'General waste',
    includes: 'Dirty wrappers, tissues, nappies and mixed-material items',
    category: 'Not for pickup',
    isRecyclable: false,
    quickSummary: 'Bag it, tie it, into the council bin',
    steps: [
      { stepNumber: 1, title: 'Into a rubbish bag', detail: 'Dirty, wet or mixed-material items like tissues, snack packets and nappies go in a black rubbish bag.' },
      { stepNumber: 2, title: 'Tie it', detail: 'Tie the bag tightly closed when it is full.' },
      { stepNumber: 3, title: 'Into the council bin', detail: 'Put the tied bag in your council bin for the usual collection.' },
    ],
    afterPickup: 'Collected by the council truck for disposal.',
    importantNote: 'Batteries, e-waste and chemicals are hazardous: take them to an approved drop-off point.',
    snapBotSuggestions: [
      'What belongs in general residual waste?',
      'Where can I dispose of e-waste and old electronics in Perak?',
      'What is the scheduled 2+1 collection system?',
    ],
  },
};

export function getRecyclingGuide(className: string): RecyclingClassGuide {
  const normalized = className.toLowerCase().trim() as RecyclingGuideClass;
  if (normalized in RECYCLING_GUIDES) {
    return RECYCLING_GUIDES[normalized];
  }
  return RECYCLING_GUIDES.general_waste;
}
