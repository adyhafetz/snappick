import { constant, rotatePoint, track, type Ease, type Track } from './sceneTimeline';

/**
 * Shared building blocks for the "pour and collect" guide scenes (plastic, glass): items float in high above a container,
 * open, tip and pour beside it until empty, then either get squashed and drop out of sight (plastic) or are set down
 * whole and upright in it (glass). Positions are in a 320 x 180 canvas (16:9) that GuideScene scales to its width.
 * Sprite names refer to cut-out PNGs in assets/animations/<class>/.
 */

export const CANVAS = { width: 320, height: 180 } as const;
export const ENTER_Y = -45;

export type Size = { w: number; h: number };

export interface SpriteTracks {
  x: Track;
  y: Track;
  rot: Track;
  scaleX: Track;
  scaleY: Track;
  opacity: Track;
}

export interface PourTracks {
  color: string;
  /** Height of the mouth the liquid leaves from (the stream starts at the scene's streamX at this height). */
  mouthY: number;
  /** How far right the falling stream curves before it lands; the puddle forms at streamX + drift. */
  drift: number;
  /** Stream: a curved ribbon from the mouth, drawn between heights `top` and `bottom`, `width` wide at the mouth. */
  top: Track;
  bottom: Track;
  width: Track;
  drips: { y: Track; opacity: Track }[];
  puddleWidth: Track;
  puddleOpacity: Track;
}

export interface SceneItem {
  id: string;
  sprite: string;
  size: Size;
  crushedSprite?: string;
  crushedSize?: Size;
  body: SpriteTracks;
  /** Opacity of the crushed sprite (drawn in the same box as the body). */
  crushedOpacity?: Track;
  /** Liquid level as a fraction of the sprite height: `base` fills up from the bottom, `neck` down from the top. */
  liquid?: { sprite: string; base: Track; neck: Track };
  /** Cap or lid: drawn in canvas coordinates, not attached to the body. */
  part?: { sprite: string; size: Size; tracks: SpriteTracks };
  pour?: PourTracks;
  /** 'hidden': ends inside the container out of sight. 'standing': ends upright in it with its top showing. */
  finish: 'hidden' | 'standing';
  pourStart?: number;
  pourEnd?: number;
  pourDeg?: number;
  mouthLocal?: { x: number; y: number };
  hoverY: number;
  start: number;
  end: number;
}

export interface Container {
  /** The whole container, drawn behind the items. */
  sprite: string;
  /** Only its front wall (below the opening's front rim), drawn over the items so they go INTO the container. */
  frontSprite: string;
  x: number;
  y: number;
  size: Size;
  /** Top edge of the container (its back rim). */
  top: number;
  /** The front rim at the centre: an item inside the body is hidden below this line. */
  rimY: number;
  /** Half the width of the container body (the sprite is wider because of its shadow). */
  bodyHalfWidth: number;
}

/** What GuideScene draws, back to front. */
export type Layer =
  | { kind: 'sprite'; sprite: string; x: number; y: number; size: Size; opacity?: Track }
  | { kind: 'item'; id: string }
  | { kind: 'parts' }
  | { kind: 'pours' }
  /** A plain coloured bar, e.g. twine round a stack; it grows from its top-left corner as `w` and `h` change. */
  | { kind: 'rect'; color: string; x: number; y: number; w: Track; h: Track; opacity: Track };

export interface Scene {
  items: SceneItem[];
  /** The container items pour beside and go into (absent for scenes like paper stacks). */
  container?: Container;
  layers: Layer[];
  /** Where every pour lands: beside the container on its right, on the ground. */
  streamX: number;
  groundY: number;
  loopSeconds: number;
  /** Clock time shown as a still frame when the phone asks for reduced motion. */
  stillSeconds: number;
}

/** Back of the container, the items, caps and lids, the container's front wall, then the pours. */
export function containerLayers(c: Container, items: SceneItem[], opacity?: Track): Layer[] {
  return [
    { kind: 'sprite', sprite: c.sprite, x: c.x, y: c.y, size: c.size, opacity },
    ...items.map((i): Layer => ({ kind: 'item', id: i.id })),
    { kind: 'parts' },
    { kind: 'sprite', sprite: c.frontSprite, x: c.x, y: c.y, size: c.size, opacity },
    { kind: 'pours' },
  ];
}

type Key = [number, number, Ease?];
export const at = (offset: number, keys: Key[]): Track => track(keys.map(([t, v, e]) => [t + offset, v, e] as Key));

/** X for the item's centre so that its mouth, tipped by `deg`, sits exactly above `streamX`. */
export function pourCentreX(streamX: number, mouthLocal: { x: number; y: number }, deg: number): number {
  return streamX - rotatePoint(mouthLocal.x, mouthLocal.y, deg).x;
}

export function mouthY(hoverY: number, mouthLocal: { x: number; y: number }, deg: number): number {
  return hoverY + rotatePoint(mouthLocal.x, mouthLocal.y, deg).y;
}

export interface PourItemSpec {
  id: string;
  sprite: string;
  /** Item start time on the scene clock. */
  o: number;
  size: Size;
  hoverY: number;
  deg: number;
  mouthLocal: { x: number; y: number };
  /** Absent for opaque items (metal): no visible liquid level, only the stream. */
  liquidSprite?: string;
  color: string;
  streamWidth: number;
  /** Sideways curve of the falling stream (canvas units, default 9). */
  drift?: number;
  puddleWidth: number;
  liquidStart: number;
  /** Seconds from the start of the item. */
  arrive: number;
  tipStart: number;
  pourSeconds: number;
  /** Pause after tipping back (time for a cap or lid to go back on). */
  closeSeconds: number;
  /** Squash and drop out of sight, or set down whole and upright at (x, y) inside the container. */
  finish: { kind: 'squash'; crushedSprite: string; crushedSize: Size; dropY: number } | { kind: 'place'; x: number; y: number; fadeAt: number };
  homeX: number;
  streamX: number;
  groundY: number;
}

export function pourItem(s: PourItemSpec): SceneItem {
  const { o } = s;
  const pourX = pourCentreX(s.streamX, s.mouthLocal, s.deg);
  const tipEnd = s.tipStart + 0.45;
  const pourEnd = tipEnd + s.pourSeconds;
  const backEnd = pourEnd + 0.4;
  const finishStart = backEnd + s.closeSeconds;
  const my = mouthY(s.hoverY, s.mouthLocal, s.deg);
  const drainEnd = pourEnd - 0.15;

  const xKeys: Key[] = [[0, s.homeX], [s.tipStart, s.homeX], [tipEnd, pourX], [pourEnd, pourX], [backEnd, s.homeX]];
  const rot = at(o, [[s.tipStart, 0], [tipEnd, s.deg], [pourEnd, s.deg], [backEnd, 0]]);
  let body: SpriteTracks;
  let end: number;
  let crushedOpacity: Track | undefined;
  if (s.finish.kind === 'squash') {
    const squashEnd = finishStart + 0.3;
    end = squashEnd + 0.5;
    body = {
      x: at(o, xKeys),
      y: at(o, [[0, ENTER_Y, 'out'], [s.arrive, s.hoverY], [squashEnd, s.hoverY, 'in'], [end, s.finish.dropY]]),
      rot,
      scaleX: at(o, [[finishStart, 1], [finishStart + 0.15, 1.12], [squashEnd, 1]]),
      scaleY: at(o, [[finishStart, 1], [finishStart + 0.15, 0.82], [squashEnd, 1]]),
      opacity: at(o, [[finishStart, 1], [squashEnd, 0]]),
    };
    crushedOpacity = at(o, [[finishStart, 0], [squashEnd, 1]]);
  } else {
    // Glide over to its place, then lower it gently and upright into the container.
    const overEnd = finishStart + 0.45;
    end = overEnd + 0.75;
    body = {
      x: at(o, [...xKeys, [finishStart, s.homeX], [overEnd, s.finish.x]]),
      y: at(o, [[0, ENTER_Y, 'out'], [s.arrive, s.hoverY], [overEnd, s.hoverY], [end, s.finish.y]]),
      rot,
      scaleX: constant(1),
      scaleY: constant(1),
      // Everything fades out together just before the loop restarts with an empty container.
      opacity: track([[s.finish.fadeAt, 1], [s.finish.fadeAt + 0.4, 0]]),
    };
  }

  const pour: PourTracks = {
    color: s.color,
    mouthY: my,
    drift: s.drift ?? 9,
    top: at(o, [[tipEnd, my], [drainEnd, my, 'in'], [pourEnd + 0.2, s.groundY]]),
    bottom: at(o, [[tipEnd, my, 'in'], [tipEnd + 0.2, s.groundY]]),
    width: at(o, [
      [tipEnd - 0.01, 0],
      [tipEnd + 0.05, s.streamWidth],
      [drainEnd - 0.5, s.streamWidth],
      [drainEnd, s.streamWidth * 0.35],
      [pourEnd + 0.2, 0],
    ]),
    drips: [0, 0.28].map((d) => {
      const t0 = pourEnd + 0.15 + d;
      return {
        y: at(o, [[t0, my, 'in'], [t0 + 0.32, s.groundY]]),
        opacity: at(o, [[t0 - 0.01, 0, 'linear'], [t0, 1], [t0 + 0.32, 1, 'linear'], [t0 + 0.33, 0]]),
      };
    }),
    puddleWidth: at(o, [[tipEnd + 0.15, 0, 'out'], [drainEnd, s.puddleWidth]]),
    puddleOpacity: at(o, [[0, 1], [pourEnd + 0.5, 1], [pourEnd + 2.2, 0]]),
  };

  return {
    id: s.id,
    sprite: s.sprite,
    size: s.size,
    crushedSprite: s.finish.kind === 'squash' ? s.finish.crushedSprite : undefined,
    crushedSize: s.finish.kind === 'squash' ? s.finish.crushedSize : undefined,
    body,
    crushedOpacity,
    liquid: s.liquidSprite
      ? {
          sprite: s.liquidSprite,
          base: at(o, [[s.tipStart, s.liquidStart], [tipEnd, 0]]),
          neck: at(o, [[s.tipStart, 0], [tipEnd, s.liquidStart * 0.55, 'linear'], [drainEnd, 0]]),
        }
      : undefined,
    pour,
    finish: s.finish.kind === 'squash' ? 'hidden' : 'standing',
    pourStart: o + tipEnd,
    pourEnd: o + drainEnd,
    pourDeg: s.deg,
    mouthLocal: s.mouthLocal,
    hoverY: s.hoverY,
    start: o,
    end: o + end,
  };
}

/** Seconds (from the item's start) when the item is back upright after pouring. */
export function backUprightAt(spec: Pick<PourItemSpec, 'tipStart' | 'pourSeconds'>): number {
  return spec.tipStart + 0.45 + spec.pourSeconds + 0.4;
}

/**
 * A cap or lid that comes off before the pour and waits beside the item. With `onAt` it goes back on before the squash
 * and fades as the crushed sprite (which has its own cap) takes over; without it, it is set aside and fades away.
 */
export function partTracks(opts: {
  o: number;
  item: SceneItem;
  homeX: number;
  offsetY: number;
  restX: number;
  restY: number;
  offAt: number;
  onAt?: number;
  fadeAt: number;
}): SpriteTracks {
  const { o, item, homeX, offsetY, restX, restY, offAt, onAt, fadeAt } = opts;
  const attachedY = item.hoverY + offsetY;
  const arrive = item.body.y.t[1] - o;
  const back: Key[] = onAt === undefined ? [] : [[onAt, restX], [onAt + 0.35, homeX]];
  const backY: Key[] = onAt === undefined ? [] : [[onAt, restY], [onAt + 0.35, attachedY]];
  const backRot: Key[] = onAt === undefined ? [] : [[onAt, -18], [onAt + 0.35, 0]];
  return {
    x: at(o, [[0, homeX], [offAt + 0.25, homeX], [offAt + 0.6, restX], ...back]),
    y: at(o, [[0, ENTER_Y + offsetY, 'out'], [arrive, attachedY], [offAt + 0.25, attachedY - 9], [offAt + 0.6, restY], ...backY]),
    rot: at(o, [[offAt, 0], [offAt + 0.08, -12], [offAt + 0.16, 12], [offAt + 0.25, 0], [offAt + 0.6, -18], ...backRot]),
    scaleX: constant(1),
    scaleY: constant(1),
    opacity: at(o, [[fadeAt, 1], [fadeAt + 0.25, 0]]),
  };
}

export interface DropItemSpec {
  id: string;
  sprite: string;
  size: Size;
  /** Start time on the scene clock. */
  o: number;
  /** Floats in from above at `fromX` to (hoverX, hoverY), waits, then moves down to (toX, toY). */
  fromX: number;
  hoverX: number;
  hoverY: number;
  toX: number;
  toY: number;
  arrive?: number;
  wait?: number;
  drop?: number;
  /** Rotation while floating in (a gentle tumble), settling to `endRot`. */
  spin?: number;
  endRot?: number;
  /** Optional flatten before dropping (e.g. a cardboard box folded flat). */
  flatten?: { sprite: string; size: Size };
  /** Clock time (absolute) when it fades out, e.g. when its bag is tied or before the loop restarts. */
  fadeAt?: number;
  finish: 'hidden' | 'standing';
}

/** An item that just floats in and goes into a container or onto a stack (no pouring). */
export function dropItem(s: DropItemSpec): SceneItem {
  const { o } = s;
  const arrive = s.arrive ?? 0.6;
  const waitEnd = arrive + (s.wait ?? 0.25);
  const flatEnd = s.flatten ? waitEnd + 0.4 : waitEnd;
  const end = flatEnd + (s.drop ?? 0.45);
  const spin = s.spin ?? 0;
  const endRot = s.endRot ?? 0;
  const fade = s.fadeAt === undefined ? constant(1) : track([[s.fadeAt, 1], [s.fadeAt + 0.3, 0]]);
  const body: SpriteTracks = {
    x: at(o, [[0, s.fromX], [arrive, s.hoverX], [flatEnd, s.hoverX], [end, s.toX]]),
    y: at(o, [[0, ENTER_Y, 'out'], [arrive, s.hoverY], [flatEnd, s.hoverY, 'in'], [end, s.toY]]),
    rot: at(o, [[0, spin], [arrive, endRot]]),
    scaleX: s.flatten ? at(o, [[waitEnd, 1], [waitEnd + 0.2, 1.1], [flatEnd, 1]]) : constant(1),
    scaleY: s.flatten ? at(o, [[waitEnd, 1], [waitEnd + 0.2, 0.55], [flatEnd, 1]]) : constant(1),
    opacity: s.flatten ? at(o, [[waitEnd + 0.1, 1], [waitEnd + 0.3, 0]]) : fade,
  };
  return {
    id: s.id,
    sprite: s.sprite,
    size: s.size,
    crushedSprite: s.flatten?.sprite,
    crushedSize: s.flatten?.size,
    crushedOpacity: s.flatten
      ? s.fadeAt === undefined
        ? at(o, [[waitEnd + 0.1, 0], [waitEnd + 0.3, 1]])
        : track([[o + waitEnd + 0.1, 0], [o + waitEnd + 0.3, 1], [s.fadeAt, 1], [s.fadeAt + 0.3, 0]])
      : undefined,
    body,
    finish: s.finish,
    hoverY: s.hoverY,
    start: o,
    end: o + end,
  };
}
