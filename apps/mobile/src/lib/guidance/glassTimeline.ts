import { backUprightAt, partTracks, pourItem, containerLayers, type Container, type Scene, type SceneItem } from './pourScene';

/**
 * The glass guide scene: an empty open basin; a tall drink bottle, a round juice bottle and a sauce jar each float in
 * high above it, have their cap or lid taken off (set aside: lids are recycled with their own material), tip and pour
 * beside the basin until empty, then are lowered whole and upright into the basin, never broken. Sprite sizes are the
 * cut-out PNG sizes in assets/animations/glass x their scale.
 */

const SPRITE_SCALE = 0.165;
const BASIN_HEIGHT = 80;
const px = (w: number, h: number, scale = SPRITE_SCALE) => ({ w: w * scale, h: h * scale });

export const GLASS_SIZES = {
  // A wide basin (drawn wide in Flow, not stretched) so the three glass items stand side by side.
  basin: px(818, 443, BASIN_HEIGHT / 443),
  bottle: px(139, 449),
  cap: px(131, 79, 0.077),
  jug: px(164, 342),
  jugCap: px(120, 91, 0.136),
  jar: px(208, 339),
  jarLid: px(211, 122, 0.164),
} as const;

const S = GLASS_SIZES;

const BASIN: Container = {
  sprite: 'basin',
  frontSprite: 'basin_front',
  x: 160,
  y: 177 - S.basin.h / 2,
  size: S.basin,
  top: 177 - S.basin.h,
  // Front rim measured on the cut-out: 92 px down a 443 px sprite at its centre.
  rimY: 177 - S.basin.h + (92 / 443) * S.basin.h,
  bodyHalfWidth: 64,
};

const STREAM_X = 238;
const GROUND_Y = 174;
const HOME_X = BASIN.x;
const WATER = '#6ec4ec';
const JUICE = '#f5a62e';
const SAUCE = '#be3428';
const LOOP_SECONDS = 15.2;
/** All three stand in the basin until they fade out together just before the loop restarts. */
const FADE_AT = 14.6;
const env = { homeX: HOME_X, streamX: STREAM_X, groundY: GROUND_Y };

/** Centre y for an item standing in the basin with `showing` canvas units of its top above the rim. */
const standY = (h: number, showing: number) => BASIN.top - showing + h / 2;

function buildItems(): SceneItem[] {
  const bottleTiming = { arrive: 0.7, tipStart: 1.4, pourSeconds: 1.5, closeSeconds: 0.1 };
  const bottle = pourItem({
    ...env, ...bottleTiming, id: 'bottle', sprite: 'bottle', o: 0, size: S.bottle, hoverY: 38, deg: 118,
    mouthLocal: { x: 0, y: -S.bottle.h / 2 }, liquidSprite: 'bottle_liquid', color: WATER, streamWidth: 3, puddleWidth: 32, liquidStart: 0.6,
    finish: { kind: 'place', x: 118, y: standY(S.bottle.h, 18), fadeAt: FADE_AT },
  });
  bottle.part = {
    sprite: 'cap',
    size: S.cap,
    tracks: partTracks({ o: 0, item: bottle, homeX: HOME_X, offsetY: -S.bottle.h / 2 + 2, restX: 128, restY: 22, offAt: 0.75, fadeAt: backUprightAt(bottleTiming) }),
  };

  const jugStart = 4.4;
  const jugTiming = { arrive: 0.6, tipStart: 1.2, pourSeconds: 1.3, closeSeconds: 0.1 };
  const jug = pourItem({
    ...env, ...jugTiming, id: 'jug', sprite: 'jug', o: jugStart, size: S.jug, hoverY: 40, deg: 115,
    mouthLocal: { x: 0, y: -S.jug.h / 2 }, liquidSprite: 'jug_liquid', color: JUICE, streamWidth: 3.8, puddleWidth: 30, liquidStart: 0.6,
    finish: { kind: 'place', x: 160, y: standY(S.jug.h, 12), fadeAt: FADE_AT },
  });
  jug.part = {
    sprite: 'jug_cap',
    size: S.jugCap,
    tracks: partTracks({ o: jugStart, item: jug, homeX: HOME_X, offsetY: -S.jug.h / 2 + 4, restX: 126, restY: 24, offAt: 0.65, fadeAt: backUprightAt(jugTiming) }),
  };

  const jarStart = 8.6;
  const jarTiming = { arrive: 0.6, tipStart: 1.3, pourSeconds: 1.4, closeSeconds: 0.1 };
  const jar = pourItem({
    ...env, ...jarTiming, id: 'jar', sprite: 'jar', o: jarStart, size: S.jar, hoverY: 40, deg: 105,
    mouthLocal: { x: S.jar.w / 2 - 1, y: -S.jar.h / 2 + 3 }, liquidSprite: 'jar_liquid', color: SAUCE, streamWidth: 4.4, puddleWidth: 30, liquidStart: 0.55,
    finish: { kind: 'place', x: 203, y: standY(S.jar.h, 10), fadeAt: FADE_AT },
  });
  jar.part = {
    sprite: 'jar_lid',
    size: S.jarLid,
    tracks: partTracks({ o: jarStart, item: jar, homeX: HOME_X, offsetY: -S.jar.h / 2 + 5, restX: 122, restY: 26, offAt: 0.65, fadeAt: backUprightAt(jarTiming) }),
  };

  return [bottle, jug, jar];
}

const ITEMS = buildItems();

export const GLASS_SCENE: Scene = {
  items: ITEMS,
  container: BASIN,
  layers: containerLayers(BASIN, ITEMS),
  streamX: STREAM_X,
  groundY: GROUND_Y,
  loopSeconds: LOOP_SECONDS,
  stillSeconds: 2.6,
};
