import { dropItem, type Layer, type Scene, type SceneItem, type Size } from './pourScene';

/**
 * The paper guide scene: two neat stacks on the ground. On the left, newspaper, office paper and a magazine float in and
 * stack one by one; on the right, cardboard boxes float in, are folded flat and stack one by one. Sprite sizes are the
 * cut-out PNG sizes in assets/animations/paper x SCALE. (An earlier version also tied each stack with twine; it read
 * badly at this size, so the scene now ends on the two stacks.)
 */

const SCALE = 0.17;
const px = (w: number, h: number, scale = SCALE) => ({ w: w * scale, h: h * scale });

export const PAPER_SIZES = {
  newspaper: px(398, 206),
  office_paper: px(363, 192),
  magazine: px(386, 197),
  box: px(322, 319),
  flat_box: px(482, 218),
} as const;

const S = PAPER_SIZES;
export const GROUND_Y = 174;
export const LEFT_X = 95;
export const RIGHT_X = 225;
/** How much of a slab's height the next slab rises by (the rest is its top face, hidden under the next one). */
const STACK_STEP = 0.3;

/** Centre y for each slab so it rests on the ground or on the slab below. */
export function stackCentres(sizes: Size[]): number[] {
  let base = GROUND_Y;
  return sizes.map((s) => {
    const y = base - s.h / 2;
    base -= s.h * STACK_STEP;
    return y;
  });
}

const LEFT = [
  { id: 'newspaper', sprite: 'newspaper', size: S.newspaper },
  { id: 'office_paper', sprite: 'office_paper', size: S.office_paper },
  { id: 'magazine', sprite: 'magazine', size: S.magazine },
  { id: 'newspaper_2', sprite: 'newspaper', size: S.newspaper },
];
const RIGHT_COUNT = 3;
const LEFT_STEP = 1.2;
const RIGHT_START = LEFT.length * LEFT_STEP + 0.5;
const RIGHT_STEP = 1.7;
/** Both stacks are complete: they stay on screen for a moment, then fade before the loop restarts. */
export const STACKS_DONE_AT = RIGHT_START + RIGHT_COUNT * RIGHT_STEP;
const FADE_AT = STACKS_DONE_AT + 1.6;
const LOOP_SECONDS = FADE_AT + 0.6;

function buildItems(): { items: SceneItem[]; layers: Layer[] } {
  const leftY = stackCentres(LEFT.map((p) => p.size));
  const left = LEFT.map((p, i) =>
    dropItem({
      ...p,
      o: i * LEFT_STEP,
      fromX: LEFT_X + (i % 2 ? 14 : -14),
      hoverX: LEFT_X,
      hoverY: 40,
      toX: LEFT_X + (i % 2 ? 1.5 : -1.5),
      toY: leftY[i],
      arrive: 0.55,
      wait: 0.15,
      drop: 0.45,
      spin: i % 2 ? 12 : -12,
      fadeAt: FADE_AT,
      finish: 'standing',
    }),
  );
  const rightY = stackCentres(Array.from({ length: RIGHT_COUNT }, () => S.flat_box));
  const right = rightY.map((y, i) =>
    dropItem({
      id: `box_${i + 1}`,
      sprite: 'box',
      size: S.box,
      o: RIGHT_START + i * RIGHT_STEP,
      fromX: RIGHT_X + (i % 2 ? 12 : -12),
      hoverX: RIGHT_X,
      hoverY: 40,
      toX: RIGHT_X + (i % 2 ? 1.5 : -1.5),
      toY: y,
      arrive: 0.6,
      wait: 0.2,
      drop: 0.5,
      flatten: { sprite: 'flat_box', size: S.flat_box },
      fadeAt: FADE_AT,
      finish: 'standing',
    }),
  );

  const items = [...left, ...right];
  return { items, layers: items.map((i): Layer => ({ kind: 'item', id: i.id })) };
}

const BUILT = buildItems();

export const PAPER_SCENE: Scene = {
  items: BUILT.items,
  layers: BUILT.layers,
  streamX: 0,
  groundY: GROUND_Y,
  loopSeconds: LOOP_SECONDS,
  stillSeconds: RIGHT_START + RIGHT_STEP + 1.0,
};
