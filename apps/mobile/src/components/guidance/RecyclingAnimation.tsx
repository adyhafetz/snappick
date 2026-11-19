import React from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import type { RecyclingGuideClass } from '@/lib/guidance/recyclingGuides';

interface RecyclingAnimationProps {
  recyclingClass: RecyclingGuideClass | string;
  size?: number;
}

const RECYCLING_ANIMATION_ASSETS: Record<string, number> = {
  plastic: require('@/assets/animations/plastic.webp'),
  metal: require('@/assets/animations/metal.webp'),
  paper: require('@/assets/animations/paper.webp'),
  glass: require('@/assets/animations/glass.webp'),
  food_waste: require('@/assets/animations/food_waste.webp'),
  general_waste: require('@/assets/animations/general_waste.webp'),
};

export function RecyclingAnimation({ recyclingClass, size = 135 }: RecyclingAnimationProps) {
  const normClass = (recyclingClass || 'general_waste').toLowerCase() as RecyclingGuideClass;
  const asset = RECYCLING_ANIMATION_ASSETS[normClass] ?? RECYCLING_ANIMATION_ASSETS.general_waste;

  return (
    <View
      style={{ width: '100%', height: size }}
      className="items-center justify-center overflow-hidden"
    >
      <Image
        source={asset}
        contentFit="contain"
        autoplay
        style={{ width: '100%', height: '100%' }}
      />
    </View>
  );
}
