import React from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { RecyclingGuideClass } from '@/lib/guidance/recyclingGuides';
import type { Scene } from '@/lib/guidance/pourScene';
import { PLASTIC_SCENE } from '@/lib/guidance/plasticTimeline';
import { GLASS_SCENE } from '@/lib/guidance/glassTimeline';
import { METAL_SCENE } from '@/lib/guidance/metalTimeline';
import { PAPER_SCENE } from '@/lib/guidance/paperTimeline';
import { FOOD_SCENE } from '@/lib/guidance/foodTimeline';
import { GENERAL_SCENE } from '@/lib/guidance/generalTimeline';
import { GuideScene, type SpriteMap } from './GuideScene';
import { FOOD_SPRITES, GENERAL_SPRITES, GLASS_SPRITES, METAL_SPRITES, PAPER_SPRITES, PLASTIC_SPRITES } from './guideSprites';

/**
 * The guide animation shown after a scan, acting out the guide's 3 preparation steps for its class. Each class is played
 * in the app from cut-out illustrations and keyframes (GuideScene and lib/guidance/*Timeline.ts), so every loop is
 * identical. Only the visible guide plays, and it starts from the beginning whenever its page comes into view; with the
 * phone's reduce-motion setting on it shows a still frame. Unknown classes show the general waste scene.
 */
interface RecyclingAnimationProps {
  recyclingClass: RecyclingGuideClass | string;
  /** Fixed height; without it the animation fills the width at its own 16:9 shape. */
  size?: number;
  playing?: boolean;
}

const SCENES: Record<RecyclingGuideClass, { scene: Scene; sprites: SpriteMap }> = {
  plastic: { scene: PLASTIC_SCENE, sprites: PLASTIC_SPRITES },
  glass: { scene: GLASS_SCENE, sprites: GLASS_SPRITES },
  metal: { scene: METAL_SCENE, sprites: METAL_SPRITES },
  paper: { scene: PAPER_SCENE, sprites: PAPER_SPRITES },
  food_waste: { scene: FOOD_SCENE, sprites: FOOD_SPRITES },
  general_waste: { scene: GENERAL_SCENE, sprites: GENERAL_SPRITES },
};

export function RecyclingAnimation({ recyclingClass, size, playing = true }: RecyclingAnimationProps) {
  const cls = (recyclingClass || 'general_waste').toLowerCase() as RecyclingGuideClass;
  const entry = SCENES[cls] ?? SCENES.general_waste;
  const reduceMotion = useReducedMotion();
  const animate = playing && !reduceMotion;

  return (
    <View style={size ? { width: '100%', height: size } : { width: '100%' }} accessible accessibilityRole="image">
      <GuideScene scene={entry.scene} sprites={entry.sprites} playing={animate} />
    </View>
  );
}
