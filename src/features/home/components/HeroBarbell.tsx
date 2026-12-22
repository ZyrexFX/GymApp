import { createElement, useEffect, useRef, useState } from 'react';
import { Image, Platform, View } from 'react-native';

import type { BarbellTier } from '@/features/home/lib/hero';
import { HERO_BARBELL_RIG_SVG } from '@/shared/brand/rigs';
import { imageSource } from '@/shared/lib/asset';

import barbell1 from '@/shared/brand/home/hero-barbell-1.svg';
import barbell2 from '@/shared/brand/home/hero-barbell-2.svg';
import barbell3 from '@/shared/brand/home/hero-barbell-3.svg';
import barbell4 from '@/shared/brand/home/hero-barbell-4.svg';
import { createBarbell } from '@/shared/brand/home/hero-barbell-live';
import type { BarbellApi } from '@/shared/brand/home/hero-barbell-live';

const BARBELL_SOURCES = {
  1: barbell1,
  2: barbell2,
  3: barbell3,
  4: barbell4,
} as const;

/**
 * Home hero barbell. On web the brand rig is inlined and driven by the shared
 * `hero-barbell-live` motion so the plates assemble, sparkle, and animate when
 * the level tier changes. Native keeps the static SVG fallback per tier.
 */
export function HeroBarbell({
  tier,
  width,
  height,
  reduceMotion,
}: {
  tier: BarbellTier;
  width: number;
  height: number;
  reduceMotion: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<BarbellApi | null>(null);
  const prevTierRef = useRef(tier);
  const [initial] = useState(() => ({ tier, reduceMotion }));

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const host = hostRef.current;
    if (!host) return;

    host.innerHTML = HERO_BARBELL_RIG_SVG;
    const svg = host.querySelector('svg');
    if (!svg) return;
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.display = 'block';

    const api = createBarbell(svg, {
      tier: initial.tier,
      ...(initial.reduceMotion ? {} : { animate: 'assemble' as const }),
      reduceMotion: initial.reduceMotion,
    });
    apiRef.current = api;

    return () => {
      api.destroy();
      if (apiRef.current === api) apiRef.current = null;
      host.innerHTML = '';
    };
  }, [initial]);

  useEffect(() => {
    if (prevTierRef.current === tier) return;
    prevTierRef.current = tier;
    apiRef.current?.setTier(tier);
  }, [tier]);

  useEffect(() => {
    apiRef.current?.setReducedMotion(reduceMotion);
  }, [reduceMotion]);

  if (Platform.OS !== 'web') {
    return (
      <View style={{ width, height }} accessible={false}>
        <Image
          source={imageSource(BARBELL_SOURCES[tier])}
          style={{ width, height }}
          resizeMode="contain"
          accessible={false}
        />
      </View>
    );
  }

  return (
    <View testID="hero-barbell" style={{ width, height }} pointerEvents="none" accessible={false}>
      {createElement('div', {
        ref: hostRef,
        'aria-hidden': true,
        style: { width: '100%', height: '100%' },
      })}
    </View>
  );
}
