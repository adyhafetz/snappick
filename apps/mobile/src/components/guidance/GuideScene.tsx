import React, { useEffect, useState } from 'react';
import { Image, View, type ImageSourcePropType, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { sample } from '@/lib/guidance/sceneTimeline';
import { puddlePath, streamPath, streamX } from '@/lib/guidance/pourShapes';
import { CANVAS, type Layer, type PourTracks, type Scene, type SceneItem, type SpriteTracks } from '@/lib/guidance/pourScene';

/**
 * A guide animation played in the app from cut-out illustrations and keyframes (lib/guidance/pourScene.ts and the
 * per-class timelines). Every loop is identical: items never change shape or refill.
 */

export type SpriteMap = Record<string, ImageSourcePropType>;

interface SceneProps {
  clock: SharedValue<number>;
  /** Layout units (dp) per canvas unit. */
  k: number;
  sprites: SpriteMap;
  streamX: number;
  groundY: number;
}

/** Positions a square box of side `box` (canvas units) so its centre follows the tracks. */
function useSpriteStyle(tr: SpriteTracks, box: number, { clock, k }: SceneProps) {
  return useAnimatedStyle(() => {
    const t = clock.value;
    return {
      transform: [
        { translateX: (sample(tr.x, t) - box / 2) * k },
        { translateY: (sample(tr.y, t) - box / 2) * k },
        { rotate: `${sample(tr.rot, t)}deg` },
        { scaleX: sample(tr.scaleX, t) },
        { scaleY: sample(tr.scaleY, t) },
      ],
    };
  });
}

function LiquidWindow({ item, from, box, p }: { item: SceneItem; from: 'base' | 'neck'; box: number; p: SceneProps }) {
  const { w, h } = item.size;
  const { k, clock } = p;
  const left = ((box - w) / 2) * k;
  const top0 = ((box - h) / 2) * k;
  const tr = from === 'base' ? item.liquid!.base : item.liquid!.neck;
  const windowStyle = useAnimatedStyle(() => {
    const f = sample(tr, clock.value);
    return from === 'base' ? { top: top0 + h * (1 - f) * k, height: h * f * k } : { top: top0, height: h * f * k };
  });
  const imageStyle = useAnimatedStyle(() => {
    const f = sample(tr, clock.value);
    return { top: from === 'base' ? -h * (1 - f) * k : 0 };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left, width: w * k, overflow: 'hidden' }, windowStyle]}>
      <Animated.Image
        source={p.sprites[item.liquid!.sprite]}
        resizeMode="stretch"
        style={[{ position: 'absolute', left: 0, width: w * k, height: h * k }, imageStyle]}
      />
    </Animated.View>
  );
}

function ItemSprite({ item, p }: { item: SceneItem; p: SceneProps }) {
  const { k, clock } = p;
  const box = Math.max(item.size.w, item.size.h, item.crushedSize?.w ?? 0, item.crushedSize?.h ?? 0);
  const boxStyle = useSpriteStyle(item.body, box, p);
  const emptyOpacity = useAnimatedStyle(() => ({ opacity: sample(item.body.opacity, clock.value) }));
  const crushedTrack = item.crushedOpacity;
  const crushedOpacity = useAnimatedStyle(() => ({ opacity: crushedTrack ? sample(crushedTrack, clock.value) : 0 }));
  const place = (s: { w: number; h: number }) => ({
    position: 'absolute' as const,
    left: ((box - s.w) / 2) * k,
    top: ((box - s.h) / 2) * k,
    width: s.w * k,
    height: s.h * k,
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: box * k, height: box * k }, boxStyle]}>
      <Animated.View style={[place(item.size), emptyOpacity]}>
        <Image source={p.sprites[item.sprite]} resizeMode="stretch" style={{ width: '100%', height: '100%' }} />
      </Animated.View>
      {item.liquid ? <LiquidWindow item={item} from="base" box={box} p={p} /> : null}
      {item.liquid ? <LiquidWindow item={item} from="neck" box={box} p={p} /> : null}
      {item.crushedSprite && item.crushedSize ? (
        <Animated.View style={[place(item.crushedSize), crushedOpacity]}>
          <Image source={p.sprites[item.crushedSprite]} resizeMode="stretch" style={{ width: '100%', height: '100%' }} />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

function PartSprite({ item, p }: { item: SceneItem; p: SceneProps }) {
  const part = item.part!;
  const box = Math.max(part.size.w, part.size.h);
  const boxStyle = useSpriteStyle(part.tracks, box, p);
  const opacity = useAnimatedStyle(() => ({ opacity: sample(part.tracks.opacity, p.clock.value) }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: box * p.k, height: box * p.k }, boxStyle, opacity]}>
      <Image
        source={p.sprites[part.sprite]}
        resizeMode="stretch"
        style={{
          position: 'absolute',
          left: ((box - part.size.w) / 2) * p.k,
          top: ((box - part.size.h) / 2) * p.k,
          width: part.size.w * p.k,
          height: part.size.h * p.k,
        }}
      />
    </Animated.View>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Poured liquid, drawn in canvas units in an SVG the size of the canvas: the stream curves down from the mouth,
 * narrowing and rippling as it falls, and lands in an irregular puddle; drips follow the same curve.
 */
function Pour({ pour, p }: { pour: PourTracks; p: SceneProps }) {
  const { clock, streamX: sx, groundY } = p;
  const streamProps = useAnimatedProps(() => {
    const t = clock.value;
    return {
      d: streamPath(sx, pour.mouthY, groundY, pour.drift, sample(pour.top, t), sample(pour.bottom, t), sample(pour.width, t), t),
    };
  });
  const puddleProps = useAnimatedProps(() => {
    const t = clock.value;
    return {
      d: puddlePath(sx + pour.drift, groundY + 1, sample(pour.puddleWidth, t)),
      fillOpacity: sample(pour.puddleOpacity, t),
    };
  });
  return (
    <Svg width={CANVAS.width * p.k} height={CANVAS.height * p.k} viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      <AnimatedPath animatedProps={puddleProps} fill={pour.color} />
      <AnimatedPath animatedProps={streamProps} fill={pour.color} />
      {pour.drips.map((d, i) => (
        <Drip key={i} drip={d} color={pour.color} mouthY={pour.mouthY} drift={pour.drift} p={p} />
      ))}
    </Svg>
  );
}

const DRIP_R = 1.4;
function Drip({ drip, color, mouthY, drift, p }: { drip: PourTracks['drips'][number]; color: string; mouthY: number; drift: number; p: SceneProps }) {
  const { clock, streamX: sx, groundY } = p;
  const props = useAnimatedProps(() => {
    const t = clock.value;
    const y = sample(drip.y, t);
    return { cx: streamX(sx, mouthY, groundY, drift, y), cy: y, fillOpacity: sample(drip.opacity, t) };
  });
  return <AnimatedCircle animatedProps={props} r={DRIP_R} fill={color} />;
}

function SpriteLayer({ layer, p }: { layer: Extract<Layer, { kind: 'sprite' }>; p: SceneProps }) {
  const tr = layer.opacity;
  const style = useAnimatedStyle(() => ({ opacity: tr ? sample(tr, p.clock.value) : 1 }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: (layer.x - layer.size.w / 2) * p.k, top: (layer.y - layer.size.h / 2) * p.k, width: layer.size.w * p.k, height: layer.size.h * p.k },
        style,
      ]}
    >
      <Image source={p.sprites[layer.sprite]} resizeMode="stretch" style={{ width: '100%', height: '100%' }} />
    </Animated.View>
  );
}

function RectLayer({ layer, p }: { layer: Extract<Layer, { kind: 'rect' }>; p: SceneProps }) {
  const style = useAnimatedStyle(() => {
    const t = p.clock.value;
    return { width: Math.max(sample(layer.w, t), 0) * p.k, height: Math.max(sample(layer.h, t), 0) * p.k, opacity: sample(layer.opacity, t) };
  });
  return (
    <Animated.View
      style={[{ position: 'absolute', left: layer.x * p.k, top: layer.y * p.k, borderRadius: p.k, backgroundColor: layer.color }, style]}
    />
  );
}

export function GuideScene({ scene, sprites, playing }: { scene: Scene; sprites: SpriteMap; playing: boolean }) {
  const clock = useSharedValue(scene.stillSeconds);
  const [width, setWidth] = useState(0);
  const { loopSeconds, stillSeconds } = scene;
  const itemsById = Object.fromEntries(scene.items.map((it) => [it.id, it]));

  useEffect(() => {
    if (!playing) {
      cancelAnimation(clock);
      clock.value = stillSeconds;
      return;
    }
    clock.value = 0;
    clock.value = withRepeat(withTiming(loopSeconds, { duration: loopSeconds * 1000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(clock);
  }, [playing, clock, loopSeconds, stillSeconds]);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const k = width / CANVAS.width;
  const p: SceneProps = { clock, k, sprites, streamX: scene.streamX, groundY: scene.groundY };
  return (
    <View onLayout={onLayout} style={{ width: '100%', aspectRatio: CANVAS.width / CANVAS.height, overflow: 'hidden', backgroundColor: '#ffffff' }}>
      {width > 0 ? (
        <>
          {/* Drawn back to front, e.g. container, items, the container's front wall (so items go INTO it), pours. */}
          {scene.layers.map((layer, i) => {
            switch (layer.kind) {
              case 'sprite':
                return <SpriteLayer key={i} layer={layer} p={p} />;
              case 'item': {
                const item = itemsById[layer.id];
                return item ? <ItemSprite key={i} item={item} p={p} /> : null;
              }
              case 'parts':
                return scene.items.filter((it) => it.part).map((it) => <PartSprite key={`${i}-${it.id}`} item={it} p={p} />);
              case 'pours':
                return scene.items.filter((it) => it.pour).map((it) => <Pour key={`${i}-${it.id}`} pour={it.pour!} p={p} />);
              case 'rect':
                return <RectLayer key={i} layer={layer} p={p} />;
            }
          })}
        </>
      ) : null}
    </View>
  );
}
