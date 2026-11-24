import { containerLayers, pourItem, type Scene, type SceneItem } from './pourScene';
import { BAG } from './plasticTimeline';

/**
 * The metal guide scene, played like plastic in the same recycling bag: a drink can, a food tin and a foil tray each
 * float in high above the bag, tip and pour beside it until empty (metal is opaque, so only the stream thins out), get
 * crushed and drop into the bag. Sprite sizes are the cut-out PNG sizes in assets/animations/metal x their scale.
 */

const px = (w: number, h: number, scale: number) => ({ w: w * scale, h: h * scale });

export const METAL_SIZES = {
  can: px(170, 335, 0.155),
  canCrushed: px(182, 309, 0.155),
  tin: px(198, 323, 0.15),
  tinCrushed: px(220, 295, 0.15),
  tray: px(427, 253, 0.12),
  trayCrushed: px(296, 264, 0.12),
} as const;

const S = METAL_SIZES;
const STREAM_X = 205;
const GROUND_Y = 174;
const IN_BAG_Y = 145;
const env = { homeX: BAG.x, streamX: STREAM_X, groundY: GROUND_Y };

function buildItems(): SceneItem[] {
  const can = pourItem({
    ...env, id: 'can', sprite: 'can', o: 0, size: S.can, hoverY: 38, deg: 120,
    mouthLocal: { x: 3, y: -S.can.h / 2 }, color: '#9a6232', streamWidth: 3, puddleWidth: 30, liquidStart: 0,
    arrive: 0.7, tipStart: 1.0, pourSeconds: 1.4, closeSeconds: 0.05,
    finish: { kind: 'squash', crushedSprite: 'can_crushed', crushedSize: S.canCrushed, dropY: IN_BAG_Y },
  });
  const tin = pourItem({
    ...env, id: 'tin', sprite: 'tin', o: 3.9, size: S.tin, hoverY: 38, deg: 112,
    mouthLocal: { x: S.tin.w / 2 - 1, y: -S.tin.h / 2 + 2 }, color: '#d8742a', streamWidth: 4.2, puddleWidth: 30, liquidStart: 0,
    arrive: 0.6, tipStart: 0.85, pourSeconds: 1.3, closeSeconds: 0.05,
    finish: { kind: 'squash', crushedSprite: 'tin_crushed', crushedSize: S.tinCrushed, dropY: IN_BAG_Y },
  });
  const tray = pourItem({
    ...env, id: 'tray', sprite: 'tray', o: 7.6, size: S.tray, hoverY: 42, deg: 100,
    mouthLocal: { x: S.tray.w / 2 - 2, y: -S.tray.h / 2 + 3 }, color: '#7a4a28', streamWidth: 3.6, puddleWidth: 28, liquidStart: 0,
    arrive: 0.6, tipStart: 0.85, pourSeconds: 1.1, closeSeconds: 0.05,
    finish: { kind: 'squash', crushedSprite: 'tray_crushed', crushedSize: S.trayCrushed, dropY: IN_BAG_Y },
  });
  return [can, tin, tray];
}

const ITEMS = buildItems();

export const METAL_SCENE: Scene = {
  items: ITEMS,
  container: BAG,
  layers: containerLayers(BAG, ITEMS),
  streamX: STREAM_X,
  groundY: GROUND_Y,
  loopSeconds: 12.6,
  stillSeconds: 2.2,
};
