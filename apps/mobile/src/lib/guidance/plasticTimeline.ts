import { constant } from './sceneTimeline';
import { ENTER_Y, at, backUprightAt, partTracks, pourItem, containerLayers, type Container, type Scene, type SceneItem } from './pourScene';

/**
 * The plastic guide scene: an empty recycling bag; a water bottle, a food tub and a drink cup each float in high above
 * it, open (cap off, lid off), tip and pour beside the bag until empty, close, get squashed and drop into the bag; then a
 * carrier bag floats straight in. Sprite sizes are the cut-out PNG sizes in assets/animations/plastic x SPRITE_SCALE.
 */

const SPRITE_SCALE = 0.23;
const BAG_HEIGHT = 86;
const px = (w: number, h: number, scale = SPRITE_SCALE) => ({ w: w * scale, h: h * scale });

export const SIZES = {
  bag: px(491, 439, BAG_HEIGHT / 439),
  bottle: px(97, 248),
  bottleCrushed: px(120, 239),
  cap: px(82, 63, 0.13),
  tub: px(187, 150),
  tubCrushed: px(192, 110),
  tubLid: px(191, 82),
  cup: px(127, 249),
  cupCrushed: px(137, 241),
  carrier: px(189, 226),
} as const;

/** The recycling bag, also used by the metal scene. */
export const BAG: Container = {
  sprite: 'bag',
  frontSprite: 'bag_front',
  x: 160,
  y: 177 - SIZES.bag.h / 2,
  size: SIZES.bag,
  top: 177 - SIZES.bag.h,
  // Front rim measured on the cut-out: 66 px down a 439 px sprite at its centre.
  rimY: 177 - SIZES.bag.h + (66 / 439) * SIZES.bag.h,
  bodyHalfWidth: 33,
};

const STREAM_X = 205;
const GROUND_Y = 174;
const HOME_X = BAG.x;
/** Where an item rests once dropped: fully inside the bag, hidden behind it. */
const IN_BAG_Y = 142;
const WATER = '#6ec4ec';
const SAUCE = '#7a4a28';
const env = { homeX: HOME_X, streamX: STREAM_X, groundY: GROUND_Y };

function buildItems(): SceneItem[] {
  // Bottle: cap off, pour water, cap back on, squash, into the bag.
  const bottleTiming = { arrive: 0.7, tipStart: 1.4, pourSeconds: 1.6, closeSeconds: 0.4 };
  const bottle = pourItem({
    ...env, ...bottleTiming, id: 'bottle', sprite: 'bottle', o: 0, size: SIZES.bottle, hoverY: 36, deg: 118,
    mouthLocal: { x: 0, y: -SIZES.bottle.h / 2 }, liquidSprite: 'bottle_liquid', color: WATER, streamWidth: 3.4, puddleWidth: 34, liquidStart: 0.62,
    finish: { kind: 'squash', crushedSprite: 'bottle_crushed', crushedSize: SIZES.bottleCrushed, dropY: IN_BAG_Y },
  });
  const bottleBack = backUprightAt(bottleTiming);
  bottle.part = {
    sprite: 'cap',
    size: SIZES.cap,
    tracks: partTracks({ o: 0, item: bottle, homeX: HOME_X, offsetY: -SIZES.bottle.h / 2 + 3, restX: 136, restY: 24, offAt: 0.75, onAt: bottleBack, fadeAt: bottleBack + 0.4 }),
  };

  // Food tub: lid off, pour sauce, lid back on, squash, into the bag.
  const tubStart = 4.75;
  const tubTiming = { arrive: 0.6, tipStart: 1.25, pourSeconds: 1.25, closeSeconds: 0.4 };
  const tub = pourItem({
    ...env, ...tubTiming, id: 'tub', sprite: 'tub', o: tubStart, size: SIZES.tub, hoverY: 40, deg: 110,
    mouthLocal: { x: SIZES.tub.w / 2 - 0.6, y: -SIZES.tub.h / 2 + 3.5 }, liquidSprite: 'tub_liquid', color: SAUCE, streamWidth: 4.2, puddleWidth: 30, liquidStart: 0.55,
    finish: { kind: 'squash', crushedSprite: 'tub_crushed', crushedSize: SIZES.tubCrushed, dropY: IN_BAG_Y },
  });
  const tubBack = backUprightAt(tubTiming);
  tub.part = {
    sprite: 'tub_lid',
    size: SIZES.tubLid,
    tracks: partTracks({ o: tubStart, item: tub, homeX: HOME_X, offsetY: -SIZES.tub.h / 2 + 3, restX: 124, restY: 26, offAt: 0.65, onAt: tubBack, fadeAt: tubBack + 0.4 }),
  };

  // Drink cup: pour the drink out through the lid, squash, into the bag.
  const cup = pourItem({
    ...env, id: 'cup', sprite: 'cup', o: 9.05, size: SIZES.cup, hoverY: 36, deg: 112,
    mouthLocal: { x: -2, y: -SIZES.cup.h / 2 + 0.28 * SIZES.cup.h }, liquidSprite: 'cup_liquid', color: WATER, streamWidth: 3.2, puddleWidth: 30, liquidStart: 0.5,
    arrive: 0.6, tipStart: 0.65, pourSeconds: 1.2, closeSeconds: 0.05,
    finish: { kind: 'squash', crushedSprite: 'cup_crushed', crushedSize: SIZES.cupCrushed, dropY: IN_BAG_Y },
  });

  // Carrier bag: floats down with a gentle sway straight into the bag.
  const co = 12.3;
  const carrier: SceneItem = {
    id: 'carrier',
    sprite: 'carrier',
    size: SIZES.carrier,
    body: {
      x: at(co, [[0, 148], [0.7, 170], [1.4, HOME_X]]),
      y: at(co, [[0, ENTER_Y, 'linear'], [1.4, 36, 'in'], [1.9, IN_BAG_Y]]),
      rot: at(co, [[0, -12], [0.7, 10], [1.4, 0]]),
      scaleX: constant(1),
      scaleY: constant(1),
      opacity: constant(1),
    },
    finish: 'hidden',
    hoverY: 36,
    start: co,
    end: co + 1.9,
  };

  return [bottle, tub, cup, carrier];
}

const ITEMS = buildItems();

export const PLASTIC_SCENE: Scene = {
  items: ITEMS,
  container: BAG,
  layers: containerLayers(BAG, ITEMS),
  streamX: STREAM_X,
  groundY: GROUND_Y,
  loopSeconds: 15,
  stillSeconds: 2.6,
};
