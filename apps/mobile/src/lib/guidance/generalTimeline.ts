import { constant, track } from './sceneTimeline';
import { at, dropItem, type Container, type Layer, type Scene, type SceneItem } from './pourScene';

/**
 * The general waste guide scene: an open black rubbish bag on the left and a council wheelie bin on the right. Rubbish
 * (a tissue, a chips packet, a foam food box, a nappy, a broken mug) drops into the bag one by one; the bag is then tied
 * (the open bag gives way to the tied one), lifted over and dropped into the bin. Sprite sizes are the cut-out PNG sizes
 * in assets/animations/general_waste x their scale.
 */

const px = (w: number, h: number, scale: number) => ({ w: w * scale, h: h * scale });
const BAG_HEIGHT = 80;
const BIN_HEIGHT = 100;

export const GENERAL_SIZES = {
  bag: px(491, 440, BAG_HEIGHT / 440),
  bin: px(491, 486, BIN_HEIGHT / 486),
  tiedBag: px(270, 319, 0.21),
  tissue: px(290, 220, 0.12),
  chips: px(283, 254, 0.12),
  foam_box: px(298, 214, 0.12),
  nappy: px(260, 232, 0.12),
  mug: px(218, 233, 0.12),
} as const;

const S = GENERAL_SIZES;

export const BLACK_BAG: Container = {
  sprite: 'black_bag',
  frontSprite: 'black_bag_front',
  x: 100,
  y: 177 - S.bag.h / 2,
  size: S.bag,
  top: 177 - S.bag.h,
  // The bag shows no inside, so its front starts just below the top edge (30 px down a 440 px sprite).
  rimY: 177 - S.bag.h + (30 / 440) * S.bag.h,
  bodyHalfWidth: 33,
};

export const BIN: Container = {
  sprite: 'bin',
  frontSprite: 'bin_front',
  x: 222,
  y: 177 - S.bin.h / 2,
  size: S.bin,
  top: 177 - S.bin.h,
  // Front rim measured on the cut-out: 125 px down a 486 px sprite at its centre.
  rimY: 177 - S.bin.h + (125 / 486) * S.bin.h,
  bodyHalfWidth: 38,
};

const IN_BAG_Y = 150;
const STEP = 1.3;
const ORDER = ['tissue', 'chips', 'foam_box', 'nappy', 'mug'] as const;
const FROM_X = [65, 135, 75, 125, 85];
const SPIN = [-140, 150, -110, 130, -160];
const LAND_X = [95, 105, 98, 103, 100];
/** Clock time when the bag is tied: the open bag (and what is in it) gives way to the tied bag. */
export const TIE_AT = ORDER.length * STEP + 0.2;
const LIFT_AT = TIE_AT + 0.6;
const OVER_BIN_AT = LIFT_AT + 1.0;
export const IN_BIN_AT = OVER_BIN_AT + 0.5;
const LOOP_SECONDS = IN_BIN_AT + 1.6;

function buildItems(): SceneItem[] {
  const scraps = ORDER.map((id, i) =>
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
      arrive: 0.65,
      wait: 0.15,
      drop: 0.45,
      spin: SPIN[i],
      endRot: i % 2 ? 6 : -6,
      fadeAt: TIE_AT,
      finish: 'hidden',
    }),
  );

  const restY = 177 - S.tiedBag.h / 2;
  const tied: SceneItem = {
    id: 'tied_bag',
    sprite: 'tied_bag',
    size: S.tiedBag,
    body: {
      x: at(0, [[LIFT_AT, BLACK_BAG.x], [OVER_BIN_AT, BIN.x]]),
      y: at(0, [[LIFT_AT, restY], [LIFT_AT + 0.5, 40], [OVER_BIN_AT, 40, 'in'], [IN_BIN_AT, 141]]),
      rot: at(0, [[LIFT_AT, 0], [LIFT_AT + 0.5, 8], [OVER_BIN_AT, 0]]),
      scaleX: constant(1),
      scaleY: constant(1),
      opacity: track([[TIE_AT, 0], [TIE_AT + 0.35, 1]]),
    },
    finish: 'hidden',
    hoverY: 40,
    start: TIE_AT,
    end: IN_BIN_AT,
  };
  return [...scraps, tied];
}

const ITEMS = buildItems();
const bagOpacity = track([[TIE_AT, 1], [TIE_AT + 0.35, 0]]);

const LAYERS: Layer[] = [
  { kind: 'sprite', sprite: BIN.sprite, x: BIN.x, y: BIN.y, size: BIN.size },
  { kind: 'sprite', sprite: BLACK_BAG.sprite, x: BLACK_BAG.x, y: BLACK_BAG.y, size: BLACK_BAG.size, opacity: bagOpacity },
  ...ORDER.map((id): Layer => ({ kind: 'item', id })),
  { kind: 'sprite', sprite: BLACK_BAG.frontSprite, x: BLACK_BAG.x, y: BLACK_BAG.y, size: BLACK_BAG.size, opacity: bagOpacity },
  { kind: 'item', id: 'tied_bag' },
  { kind: 'sprite', sprite: BIN.frontSprite, x: BIN.x, y: BIN.y, size: BIN.size },
];

export const GENERAL_SCENE: Scene = {
  items: ITEMS,
  container: BLACK_BAG,
  layers: LAYERS,
  streamX: 0,
  groundY: 174,
  loopSeconds: LOOP_SECONDS,
  stillSeconds: 2.0,
};
