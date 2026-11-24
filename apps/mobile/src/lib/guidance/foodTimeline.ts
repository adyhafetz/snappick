import { containerLayers, dropItem, type Container, type Scene, type SceneItem } from './pourScene';

/**
 * The food waste guide scene: an open compost bag; food scraps (apple core, banana peel, fish bones, vegetable peels,
 * eggshells, bread crust) float in one by one, tumbling, and drop into it. Sprite sizes are the cut-out PNG sizes in
 * assets/animations/food_waste x SCRAP_SCALE.
 */

const SCRAP_SCALE = 0.14;
const BAG_HEIGHT = 86;
const px = (w: number, h: number, scale = SCRAP_SCALE) => ({ w: w * scale, h: h * scale });

export const FOOD_SIZES = {
  bag: px(491, 440, BAG_HEIGHT / 440),
  apple: px(165, 252),
  banana: px(366, 223),
  fish: px(358, 137),
  peels: px(309, 207),
  eggshells: px(257, 174),
  bread: px(263, 222),
} as const;

const S = FOOD_SIZES;

const COMPOST_BAG: Container = {
  sprite: 'compost_bag',
  frontSprite: 'compost_bag_front',
  x: 160,
  y: 177 - S.bag.h / 2,
  size: S.bag,
  top: 177 - S.bag.h,
  // Front rim measured on the cut-out: 67 px down a 440 px sprite at its centre.
  rimY: 177 - S.bag.h + (67 / 440) * S.bag.h,
  bodyHalfWidth: 33,
};

const IN_BAG_Y = 150;
const STEP = 1.45;
const ORDER = ['apple', 'banana', 'fish', 'peels', 'eggshells', 'bread'] as const;
/** Where each scrap floats in from, so they do not all fall along the same line. */
const FROM_X = [120, 200, 135, 190, 150, 175];
const SPIN = [-160, 140, -120, 170, -150, 130];
const LAND_X = [154, 166, 158, 162, 152, 168];

function buildItems(): SceneItem[] {
  return ORDER.map((id, i) =>
    dropItem({
      id,
      sprite: id,
      size: S[id],
      o: i * STEP,
      fromX: FROM_X[i],
      hoverX: LAND_X[i],
      hoverY: 44,
      toX: LAND_X[i],
      toY: IN_BAG_Y,
      arrive: 0.7,
      wait: 0.2,
      drop: 0.45,
      spin: SPIN[i],
      endRot: i % 2 ? 8 : -8,
      finish: 'hidden',
    }),
  );
}

const ITEMS = buildItems();

export const FOOD_SCENE: Scene = {
  items: ITEMS,
  container: COMPOST_BAG,
  layers: containerLayers(COMPOST_BAG, ITEMS),
  streamX: 0,
  groundY: 174,
  loopSeconds: ORDER.length * STEP + 1.4,
  stillSeconds: 0.8,
};
