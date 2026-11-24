import { describe, expect, it } from 'vitest';
import { constant, rotatePoint, sample, track } from './sceneTimeline';
import { mouthY, type Container, type Scene, type SceneItem } from './pourScene';
import { PLASTIC_SCENE } from './plasticTimeline';
import { GLASS_SCENE } from './glassTimeline';
import { METAL_SCENE } from './metalTimeline';
import { FOOD_SCENE } from './foodTimeline';
import { BIN, BLACK_BAG, GENERAL_SCENE, IN_BIN_AT, TIE_AT as GENERAL_TIE_AT } from './generalTimeline';
import { GROUND_Y as PAPER_GROUND_Y, LEFT_X, PAPER_SCENE, RIGHT_X, STACKS_DONE_AT, stackCentres } from './paperTimeline';

const times = (from: number, to: number, step = 0.02) => {
  const out: number[] = [];
  for (let t = from; t <= to + 1e-9; t += step) out.push(t);
  return out;
};

describe('sceneTimeline', () => {
  it('holds the first and last values outside the keys', () => {
    const tr = track([[1, 10], [2, 20]]);
    expect(sample(tr, 0)).toBe(10);
    expect(sample(tr, 5)).toBe(20);
  });

  it('interpolates with the segment ease', () => {
    expect(sample(track([[0, 0, 'linear'], [2, 10]]), 0.5)).toBeCloseTo(2.5);
    expect(sample(track([[0, 0], [2, 10]]), 1)).toBeCloseTo(5); // smoothstep midpoint
    expect(sample(track([[0, 0, 'in'], [1, 10]]), 0.5)).toBeCloseTo(2.5);
    expect(sample(track([[0, 0, 'out'], [1, 10]]), 0.5)).toBeCloseTo(7.5);
  });

  it('picks the right segment in a multi-key track', () => {
    const tr = track([[0, 0, 'linear'], [1, 10, 'linear'], [2, 10, 'linear'], [3, 0]]);
    expect(sample(tr, 1.5)).toBe(10);
    expect(sample(tr, 0.5)).toBeCloseTo(5);
  });

  it('rejects keys out of time order', () => {
    expect(() => track([[1, 0], [0, 1]])).toThrow();
  });

  it('constant tracks never change', () => {
    expect(sample(constant(3), -1)).toBe(3);
    expect(sample(constant(3), 99)).toBe(3);
  });

  it('rotates clockwise in screen coordinates', () => {
    const p = rotatePoint(0, -1, 90);
    expect(p.x).toBeCloseTo(1);
    expect(p.y).toBeCloseTo(0);
  });
});

function sharedRules(name: string, scene: Scene) {
  const { items } = scene;
  const c = scene.container!;
  const pourItems = items.filter((i) => i.pour);

  describe(`${name} scene`, () => {
    it('acts out its items one after another within the loop', () => {
      for (let i = 1; i < items.length; i++) expect(items[i].start).toBeGreaterThan(items[i - 1].start);
      for (const item of items) expect(item.end).toBeLessThan(scene.loopSeconds - 0.4);
      expect(scene.stillSeconds).toBeGreaterThan(pourItems[0].pourStart!);
      expect(scene.stillSeconds).toBeLessThan(pourItems[0].pourEnd!);
    });

    it('pours beside the container, never onto it', () => {
      expect(scene.streamX).toBeGreaterThan(c.x + c.bodyHalfWidth + 6);
      for (const item of pourItems) {
        // The stream curves right as it falls, and the whole puddle lands beside the container.
        const p = item.pour!;
        expect(p.drift).toBeGreaterThan(0);
        expect(scene.streamX + p.drift - sample(p.puddleWidth, scene.loopSeconds) / 2).toBeGreaterThan(c.x + c.bodyHalfWidth);
        expect(scene.streamX + p.drift + sample(p.puddleWidth, scene.loopSeconds) / 2).toBeLessThan(320);
      }
      for (const item of pourItems) {
        const t = (item.pourStart! + item.pourEnd!) / 2;
        const p = rotatePoint(item.mouthLocal!.x, item.mouthLocal!.y, sample(item.body.rot, t));
        expect(sample(item.body.x, t) + p.x).toBeCloseTo(scene.streamX, 5);
        expect(sample(item.pour!.bottom, t)).toBeCloseTo(scene.groundY);
        expect(sample(item.pour!.top, t)).toBeCloseTo(mouthY(item.hoverY, item.mouthLocal!, item.pourDeg!));
        // The tipped item stays on the canvas.
        expect(sample(item.body.x, t) + Math.max(item.size.w, item.size.h) / 2).toBeLessThan(320);
      }
    });

    it('has a front rim between the back rim and the bottom of the container', () => {
      expect(c.rimY).toBeGreaterThan(c.top);
      expect(c.rimY).toBeLessThan(c.y);
    });

    it('hovers high above the container with a clear gap, inside the canvas', () => {
      for (const item of items) {
        expect(c.top - (item.hoverY + item.size.h / 2)).toBeGreaterThanOrEqual(20);
        expect(item.hoverY - item.size.h / 2).toBeGreaterThanOrEqual(0);
      }
    });

    it('empties every container completely before the stream stops, and never refills', () => {
      for (const item of pourItems) {
        if (item.liquid) {
          const level = (t: number) => sample(item.liquid!.base, t) + sample(item.liquid!.neck, t);
          let prev = Infinity;
          for (const t of times(0, scene.loopSeconds)) {
            const v = level(t);
            expect(v).toBeLessThanOrEqual(prev + 1e-9);
            prev = v;
          }
          expect(level(item.pourEnd!)).toBe(0);
        }
        // The stream thins out but still runs until the item is empty, then stops.
        expect(sample(item.pour!.width, item.pourEnd! - 0.01)).toBeGreaterThan(0);
        expect(sample(item.pour!.width, item.end)).toBe(0);
      }
    });

    it('starts each loop with the container empty: items above the canvas, no puddles', () => {
      for (const item of items) {
        expect(sample(item.body.y, 0) + item.size.h / 2).toBeLessThan(0);
        if (item.pour) {
          expect(sample(item.pour.puddleWidth, 0)).toBe(0);
          expect(sample(item.pour.puddleOpacity, scene.loopSeconds)).toBe(0);
        }
        if (item.part) expect(sample(item.part.tracks.opacity, scene.loopSeconds)).toBe(0);
      }
    });
  });
}

sharedRules('plastic', PLASTIC_SCENE);
sharedRules('glass', GLASS_SCENE);
sharedRules('metal', METAL_SCENE);

const ALL: [string, Scene][] = [
  ['plastic', PLASTIC_SCENE],
  ['glass', GLASS_SCENE],
  ['metal', METAL_SCENE],
  ['paper', PAPER_SCENE],
  ['food waste', FOOD_SCENE],
  ['general waste', GENERAL_SCENE],
];

/** Fully hidden behind a container's front wall: below its front rim and inside its body. */
function expectHiddenIn(c: Container, item: SceneItem, t: number) {
  const size = item.crushedSize && sample(item.crushedOpacity!, t) > 0.5 ? item.crushedSize : item.size;
  const x = sample(item.body.x, t);
  const y = sample(item.body.y, t);
  expect(y - size.h / 2).toBeGreaterThan(c.rimY);
  expect(Math.abs(x - c.x) + size.w / 2).toBeLessThan(c.bodyHalfWidth + 2);
  expect(y + size.h / 2).toBeLessThan(180);
}

for (const [name, scene] of ALL) {
  describe(`${name} scene layers`, () => {
    it('draws every item exactly once and every layer refers to a real item', () => {
      const ids = scene.items.map((i) => i.id);
      expect(new Set(ids).size).toBe(ids.length);
      const drawn = scene.layers.filter((l) => l.kind === 'item').map((l) => (l as { id: string }).id);
      expect(drawn.sort()).toEqual([...ids].sort());
    });

    it('fits the loop and its still frame inside the loop', () => {
      for (const item of scene.items) expect(item.end).toBeLessThan(scene.loopSeconds);
      expect(scene.stillSeconds).toBeGreaterThan(0);
      expect(scene.stillSeconds).toBeLessThan(scene.loopSeconds);
    });

    it('starts each loop with nothing showing yet: every item is above the canvas or invisible', () => {
      for (const item of scene.items) {
        const above = sample(item.body.y, 0) + Math.max(item.size.h, item.crushedSize?.h ?? 0) / 2 < 0;
        const invisible = sample(item.body.opacity, 0) === 0 && (!item.crushedOpacity || sample(item.crushedOpacity, 0) === 0);
        expect(above || invisible).toBe(true);
      }
    });
  });
}

describe('metal scene', () => {
  it('crushes a can, a tin and a foil tray after pouring and drops them into the bag', () => {
    const c = METAL_SCENE.container!;
    expect(METAL_SCENE.items.map((i) => i.id)).toEqual(['can', 'tin', 'tray']);
    for (const item of METAL_SCENE.items) {
      expect(item.liquid).toBeUndefined(); // metal is opaque
      expect(sample(item.crushedOpacity!, item.pourEnd!)).toBe(0);
      expect(sample(item.crushedOpacity!, item.end)).toBe(1);
      expectHiddenIn(c, item, item.end);
      expectHiddenIn(c, item, METAL_SCENE.loopSeconds);
    }
  });
});

describe('food waste scene', () => {
  it('drops each scrap into the compost bag one by one', () => {
    const c = FOOD_SCENE.container!;
    expect(c.sprite).toBe('compost_bag');
    expect(FOOD_SCENE.items.length).toBeGreaterThanOrEqual(5);
    for (let i = 1; i < FOOD_SCENE.items.length; i++) expect(FOOD_SCENE.items[i].start).toBeGreaterThanOrEqual(FOOD_SCENE.items[i - 1].end - 0.6);
    for (const item of FOOD_SCENE.items) {
      expect(c.top - (item.hoverY + item.size.h / 2)).toBeGreaterThanOrEqual(20);
      expectHiddenIn(c, item, item.end);
      expectHiddenIn(c, item, FOOD_SCENE.loopSeconds);
    }
  });
});

describe('general waste scene', () => {
  const scraps = GENERAL_SCENE.items.filter((i) => i.id !== 'tied_bag');
  const tied = GENERAL_SCENE.items.find((i) => i.id === 'tied_bag')!;

  it('drops the rubbish into the black bag before it is tied', () => {
    for (const item of scraps) {
      expect(item.end).toBeLessThanOrEqual(GENERAL_TIE_AT);
      expectHiddenIn(BLACK_BAG, item, item.end);
      expect(sample(item.body.opacity, GENERAL_TIE_AT + 0.4)).toBe(0); // gone with the open bag
    }
  });

  it('ties the bag, then lifts it into the bin', () => {
    expect(sample(tied.body.opacity, GENERAL_TIE_AT - 0.01)).toBe(0);
    expect(sample(tied.body.opacity, GENERAL_TIE_AT + 0.4)).toBe(1);
    expect(sample(tied.body.x, GENERAL_TIE_AT + 0.4)).toBe(BLACK_BAG.x);
    expectHiddenIn(BIN, tied, IN_BIN_AT);
    expectHiddenIn(BIN, tied, GENERAL_SCENE.loopSeconds);
  });
});

describe('paper scene', () => {
  const left = PAPER_SCENE.items.filter((i) => i.sprite !== 'box');
  const boxes = PAPER_SCENE.items.filter((i) => i.sprite === 'box');

  it('stacks each slab on the ground or on the one below', () => {
    const centres = stackCentres(left.map((i) => i.size));
    left.forEach((item, i) => expect(sample(item.body.y, item.end)).toBeCloseTo(centres[i]));
    expect(centres[0] + left[0].size.h / 2).toBeCloseTo(PAPER_GROUND_Y);
    const flat = stackCentres(boxes.map((b) => b.crushedSize!));
    boxes.forEach((b, i) => expect(sample(b.body.y, b.end)).toBeCloseTo(flat[i]));
  });

  it('folds every box flat before it goes on the stack', () => {
    for (const b of boxes) {
      expect(b.crushedSprite).toBe('flat_box');
      expect(sample(b.crushedOpacity!, b.end - 0.5)).toBe(1);
      expect(sample(b.body.opacity, b.end - 0.5)).toBe(0);
    }
  });

  it('finishes both stacks, holds them, then clears them before the loop restarts', () => {
    expect(STACKS_DONE_AT).toBeGreaterThanOrEqual(Math.max(...[...left, ...boxes].map((i) => i.end)));
    expect(PAPER_SCENE.loopSeconds - STACKS_DONE_AT).toBeGreaterThan(1.5); // time to see the finished stacks
    expect(PAPER_SCENE.layers.every((l) => l.kind === 'item')).toBe(true); // no twine or bows any more
  });

  it('keeps the two stacks apart and on the canvas', () => {
    expect(RIGHT_X - LEFT_X).toBeGreaterThan(80);
    for (const item of PAPER_SCENE.items) {
      const x = sample(item.body.x, item.end);
      const w = Math.max(item.size.w, item.crushedSize?.w ?? 0);
      expect(x - w / 2).toBeGreaterThan(0);
      expect(x + w / 2).toBeLessThan(320);
      expect(sample(item.body.opacity, PAPER_SCENE.loopSeconds) + (item.crushedOpacity ? sample(item.crushedOpacity, PAPER_SCENE.loopSeconds) : 0)).toBe(0);
    }
  });
});

describe('plastic scene', () => {
  const { items } = PLASTIC_SCENE;
  const c = PLASTIC_SCENE.container!;

  it('acts out bottle, tub, cup and carrier bag', () => {
    expect(items.map((i) => i.id)).toEqual(['bottle', 'tub', 'cup', 'carrier']);
  });

  it('squashes only after the pour and swaps to the crushed sprite', () => {
    for (const item of items.filter((i) => i.pour)) {
      expect(sample(item.crushedOpacity!, item.pourEnd!)).toBe(0);
      expect(sample(item.crushedOpacity!, item.end)).toBe(1);
      expect(sample(item.body.opacity, item.end)).toBe(0);
    }
  });

  it('ends every item fully inside the bag, hidden behind it, until the loop restarts', () => {
    for (const item of items) {
      expect(item.finish).toBe('hidden');
      for (const t of [item.end, PLASTIC_SCENE.loopSeconds]) {
        const y = sample(item.body.y, t);
        const x = sample(item.body.x, t);
        const size = item.crushedSize ?? item.size;
        // Fully below the front rim: hidden by the bag's front wall.
        expect(y - Math.max(size.h, item.size.h) / 2).toBeGreaterThan(c.rimY);
        expect(Math.abs(x - c.x) + Math.max(size.w, item.size.w) / 2).toBeLessThan(c.bodyHalfWidth + 2);
        expect(y + item.size.h / 2).toBeLessThan(PLASTIC_SCENE.groundY + 4);
      }
    }
  });

  it('puts caps and lids back on before the squash', () => {
    for (const item of items.filter((i) => i.part)) {
      const squash = item.end - 0.8;
      expect(sample(item.part!.tracks.x, squash)).toBeCloseTo(c.x);
      expect(sample(item.part!.tracks.opacity, squash)).toBe(1);
    }
  });
});

describe('glass scene', () => {
  const { items } = GLASS_SCENE;
  const c = GLASS_SCENE.container!;

  it('acts out three different glass shapes, each with a cap or lid', () => {
    expect(items.map((i) => i.id)).toEqual(['bottle', 'jug', 'jar']);
    for (const item of items) expect(item.part).toBeDefined();
  });

  it('keeps glass whole: no crushed sprite and no squash', () => {
    for (const item of items) {
      expect(item.crushedSprite).toBeUndefined();
      for (const t of times(0, GLASS_SCENE.loopSeconds, 0.1)) {
        expect(sample(item.body.scaleX, t)).toBe(1);
        expect(sample(item.body.scaleY, t)).toBe(1);
      }
    }
  });

  it('sets caps and lids aside: they are gone before the item goes into the basin', () => {
    for (const item of items) expect(sample(item.part!.tracks.opacity, item.end - 0.75)).toBe(0);
  });

  it('stands every item upright in the basin with its top showing, side by side, until the fade', () => {
    const fadeAt = GLASS_SCENE.loopSeconds - 0.6;
    const xs: number[] = [];
    for (const item of items) {
      expect(item.finish).toBe('standing');
      for (const t of [item.end, fadeAt]) {
        const x = sample(item.body.x, t);
        const y = sample(item.body.y, t);
        expect(sample(item.body.rot, t)).toBe(0);
        expect(sample(item.body.opacity, t)).toBe(1);
        expect(y - item.size.h / 2).toBeLessThan(c.rimY - 10); // top shows above the front rim
        expect(y + item.size.h / 2).toBeGreaterThan(c.rimY + 10); // the rest is inside, behind the front wall
        expect(y + item.size.h / 2).toBeLessThan(GLASS_SCENE.groundY);
        expect(Math.abs(x - c.x) + item.size.w / 2).toBeLessThan(c.bodyHalfWidth);
      }
      xs.push(sample(item.body.x, item.end));
      expect(sample(item.body.opacity, GLASS_SCENE.loopSeconds)).toBe(0);
    }
    xs.sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(20);
  });
});
