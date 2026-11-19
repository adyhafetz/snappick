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

export interface RecyclingClassGuide {
  className: RecyclingGuideClass;
  displayName: string;
  shortName: string;
  category: 'Recyclable' | 'Residual Waste';
  isRecyclable: boolean;
  quickSummary: string;
  steps: [RecyclingPreparationStep, RecyclingPreparationStep, RecyclingPreparationStep];
  importantNote: string;
  snapBotSuggestions: string[];
}

export const RECYCLING_GUIDES: Record<RecyclingGuideClass, RecyclingClassGuide> = {
  plastic: {
    className: 'plastic',
    displayName: 'Plastic Bottles & Containers',
    shortName: 'Plastic',
    category: 'Recyclable',
    isRecyclable: true,
    quickSummary: 'Rinse clean, squash flat & separate caps',
    steps: [
      {
        stepNumber: 1,
        title: 'Empty & Rinse',
        detail: 'Rinse out liquids, drinks, and soap residue.',
      },
      {
        stepNumber: 2,
        title: 'Squash Flat',
        detail: 'Crush the bottle firmly to save volume.',
      },
      {
        stepNumber: 3,
        title: 'Separate Caps',
        detail: 'Remove caps and place both into recycling bag.',
      },
    ],
    importantNote: 'Pesticide, motor oil, and toxic chemical bottles are prohibited.',
    snapBotSuggestions: [
      'Should I leave bottle caps on or off?',
      'Can plastic food containers be recycled?',
      'Are thin plastic bags accepted?',
    ],
  },

  metal: {
    className: 'metal',
    displayName: 'Metal Cans & Tins',
    shortName: 'Metal',
    category: 'Recyclable',
    isRecyclable: true,
    quickSummary: 'Rinse clean, crush cans & keep dry',
    steps: [
      {
        stepNumber: 1,
        title: 'Rinse Clean',
        detail: 'Rinse drink cans and food tins clean.',
      },
      {
        stepNumber: 2,
        title: 'Crush Flat',
        detail: 'Flatten drink cans; tuck sharp lids inside.',
      },
      {
        stepNumber: 3,
        title: 'Keep Dry',
        detail: 'Air dry before placing into recycling bag.',
      },
    ],
    importantNote: 'Aerosol spray cans and chemical containers must not be placed in community pickup.',
    snapBotSuggestions: [
      'Can I recycle tin cans with sharp lids?',
      'Are aerosol spray cans recyclable here?',
      'Do I need to peel off the paper labels on cans?',
    ],
  },

  paper: {
    className: 'paper',
    displayName: 'Paper & Cardboard',
    shortName: 'Paper',
    category: 'Recyclable',
    isRecyclable: true,
    quickSummary: 'Keep dry, flatten boxes & tie',
    steps: [
      {
        stepNumber: 1,
        title: 'Keep Dry',
        detail: 'Store clean and completely away from liquids.',
      },
      {
        stepNumber: 2,
        title: 'Sort Clean',
        detail: 'Discard thermal receipts and anything greasy or soiled.',
      },
      {
        stepNumber: 3,
        title: 'Flatten & Tie',
        detail: 'Strip tape, fold boxes flat, stack and tie into dry bundles.',
      },
    ],
    importantNote: 'Wet, moldy, or grease-stained paper and cardboard (such as pizza boxes) go to general waste.',
    snapBotSuggestions: [
      'Can I recycle greasy pizza boxes?',
      'Are thermal supermarket receipts recyclable?',
      'Do I need to remove all packaging tape from cardboard?',
    ],
  },

  glass: {
    className: 'glass',
    displayName: 'Glass Bottles & Jars',
    shortName: 'Glass',
    category: 'Recyclable',
    isRecyclable: true,
    quickSummary: 'Rinse clean, keep intact — never break',
    steps: [
      {
        stepNumber: 1,
        title: 'Rinse Clean',
        detail: 'Rinse drink bottles and food sauce jars.',
      },
      {
        stepNumber: 2,
        title: 'Remove Lids',
        detail: 'Separate plastic or metal caps from the glass.',
      },
      {
        stepNumber: 3,
        title: 'Keep Intact',
        detail: 'Place upright in sturdy boxes. Never shatter glass.',
      },
    ],
    importantNote: 'Window mirrors, lightbulbs, ceramics, and tempered Pyrex are not accepted.',
    snapBotSuggestions: [
      'What should I do with broken glass?',
      'Can drinking cups and ceramics be recycled with glass?',
      'Should I remove paper labels from glass jars?',
    ],
  },

  food_waste: {
    className: 'food_waste',
    displayName: 'Organic & Food Waste',
    shortName: 'Organics',
    category: 'Residual Waste',
    isRecyclable: false,
    quickSummary: 'Drain liquid, compost or seal tightly',
    steps: [
      {
        stepNumber: 1,
        title: 'Drain Liquids',
        detail: 'Drain soups, gravy, and water to prevent odor.',
      },
      {
        stepNumber: 2,
        title: 'Remove Wrappers',
        detail: 'Take off plastic films, toothpicks, and packaging.',
      },
      {
        stepNumber: 3,
        title: 'Compost or Bag',
        detail: 'Compost in garden or tie tightly in garbage bag.',
      },
    ],
    importantNote: 'Food waste is residual waste and must never be mixed into dry recyclables.',
    snapBotSuggestions: [
      'Why cant food waste be placed in the recycling bag?',
      'How can I easily compost vegetable scraps at home?',
      'How to prevent odors from organic waste?',
    ],
  },

  general_waste: {
    className: 'general_waste',
    displayName: 'General Residual Waste',
    shortName: 'Residual Waste',
    category: 'Residual Waste',
    isRecyclable: false,
    quickSummary: 'Bag securely for municipal collection',
    steps: [
      {
        stepNumber: 1,
        title: 'Confirm Non-Recyclable',
        detail: 'For dirty wrappers, diapers, and soiled tissues.',
      },
      {
        stepNumber: 2,
        title: 'Tie Bag Securely',
        detail: 'Pack into standard durable garbage bag and tie.',
      },
      {
        stepNumber: 3,
        title: 'Place in Bin',
        detail: 'Place into your scheduled curbside municipal bin.',
      },
    ],
    importantNote: 'Hazardous e-waste, car batteries, and chemicals must go to authorized drop-off depots.',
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
