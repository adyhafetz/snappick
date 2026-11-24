import type { SpriteMap } from './GuideScene';

/** Cut-out illustrations for the in-app guide scenes, keyed by the sprite names used in the class timelines. */
export const PLASTIC_SPRITES: SpriteMap = {
  bag: require('@/assets/animations/plastic/bag.png'),
  bag_front: require('@/assets/animations/plastic/bag_front.png'),
  bottle: require('@/assets/animations/plastic/bottle.png'),
  bottle_crushed: require('@/assets/animations/plastic/bottle_crushed.png'),
  bottle_liquid: require('@/assets/animations/plastic/bottle_liquid.png'),
  cap: require('@/assets/animations/plastic/cap.png'),
  tub: require('@/assets/animations/plastic/tub.png'),
  tub_crushed: require('@/assets/animations/plastic/tub_crushed.png'),
  tub_liquid: require('@/assets/animations/plastic/tub_liquid.png'),
  tub_lid: require('@/assets/animations/plastic/tub_lid.png'),
  cup: require('@/assets/animations/plastic/cup.png'),
  cup_crushed: require('@/assets/animations/plastic/cup_crushed.png'),
  cup_liquid: require('@/assets/animations/plastic/cup_liquid.png'),
  carrier: require('@/assets/animations/plastic/carrier.png'),
};

export const GLASS_SPRITES: SpriteMap = {
  basin: require('@/assets/animations/glass/basin.png'),
  basin_front: require('@/assets/animations/glass/basin_front.png'),
  bottle: require('@/assets/animations/glass/bottle.png'),
  bottle_liquid: require('@/assets/animations/glass/bottle_liquid.png'),
  cap: require('@/assets/animations/glass/cap.png'),
  jug: require('@/assets/animations/glass/jug.png'),
  jug_liquid: require('@/assets/animations/glass/jug_liquid.png'),
  jug_cap: require('@/assets/animations/glass/jug_cap.png'),
  jar: require('@/assets/animations/glass/jar.png'),
  jar_liquid: require('@/assets/animations/glass/jar_liquid.png'),
  jar_lid: require('@/assets/animations/glass/jar_lid.png'),
};

export const METAL_SPRITES: SpriteMap = {
  // Metal goes in the same recycling bag as plastic.
  bag: require('@/assets/animations/plastic/bag.png'),
  bag_front: require('@/assets/animations/plastic/bag_front.png'),
  can: require('@/assets/animations/metal/can.png'),
  can_crushed: require('@/assets/animations/metal/can_crushed.png'),
  tin: require('@/assets/animations/metal/tin.png'),
  tin_crushed: require('@/assets/animations/metal/tin_crushed.png'),
  tray: require('@/assets/animations/metal/tray.png'),
  tray_crushed: require('@/assets/animations/metal/tray_crushed.png'),
};

export const PAPER_SPRITES: SpriteMap = {
  newspaper: require('@/assets/animations/paper/newspaper.png'),
  office_paper: require('@/assets/animations/paper/office_paper.png'),
  magazine: require('@/assets/animations/paper/magazine.png'),
  box: require('@/assets/animations/paper/box.png'),
  flat_box: require('@/assets/animations/paper/flat_box.png'),
};

export const FOOD_SPRITES: SpriteMap = {
  compost_bag: require('@/assets/animations/food_waste/compost_bag.png'),
  compost_bag_front: require('@/assets/animations/food_waste/compost_bag_front.png'),
  apple: require('@/assets/animations/food_waste/apple.png'),
  banana: require('@/assets/animations/food_waste/banana.png'),
  fish: require('@/assets/animations/food_waste/fish.png'),
  peels: require('@/assets/animations/food_waste/peels.png'),
  eggshells: require('@/assets/animations/food_waste/eggshells.png'),
  bread: require('@/assets/animations/food_waste/bread.png'),
};

export const GENERAL_SPRITES: SpriteMap = {
  black_bag: require('@/assets/animations/general_waste/black_bag.png'),
  black_bag_front: require('@/assets/animations/general_waste/black_bag_front.png'),
  bin: require('@/assets/animations/general_waste/bin.png'),
  bin_front: require('@/assets/animations/general_waste/bin_front.png'),
  tied_bag: require('@/assets/animations/general_waste/tied_bag.png'),
  tissue: require('@/assets/animations/general_waste/tissue.png'),
  chips: require('@/assets/animations/general_waste/chips.png'),
  foam_box: require('@/assets/animations/general_waste/foam_box.png'),
  nappy: require('@/assets/animations/general_waste/nappy.png'),
  mug: require('@/assets/animations/general_waste/mug.png'),
};
