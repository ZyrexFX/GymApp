import { createElement, useEffect, useRef, useState } from 'react';
import { Image, Platform, View } from 'react-native';

import { PHYSIQ_BEL_RIG_SVG } from '@/shared/brand/rigs';
import { imageSource } from '@/shared/lib/asset';

import belCheerStatic from '@/shared/brand/mascot/poses/bel-cheer.svg';
import belFlexStatic from '@/shared/brand/mascot/poses/bel-flex.svg';
import belIdleStatic from '@/shared/brand/mascot/poses/bel-idle.svg';
import belCheerAnimated from '@/shared/brand/mascot/animated/bel-cheer.svg';
import belFlexAnimated from '@/shared/brand/mascot/animated/bel-flex.svg';
import belIdleAnimated from '@/shared/brand/mascot/animated/bel-idle.svg';
import belWaveAnimated from '@/shared/brand/mascot/animated/bel-wave.svg';
import { createBel } from '@/shared/brand/mascot/bel-live';
import type { BelApi, BelPoseName } from '@/shared/brand/mascot/bel-live';

const NATIVE_WAVE_MS = 1_600;

const NATIVE_STATIC_POSES: Partial<Record<BelPoseName, typeof belIdleStatic>> = {
  cheer: belCheerStatic,
  flex: belFlexStatic,
};

const NATIVE_ANIMATED_POSES: Partial<Record<BelPoseName, typeof belIdleAnimated>> = {
  cheer: belCheerAnimated,
  flex: belFlexAnimated,
};

/**
 * Home hero mascot Bel. On web the brand rig is inlined and driven by
 * `bel-live` so idle, greeting, and expression changes spring between poses
 * instead of swapping SVG files. Native keeps the image fallback.
 */
export function HeroBel({
  greeting,
  width,
  height,
  reduceMotion,
  pose = 'idle',
}: {
  greeting: boolean;
  width: number;
  height: number;
  reduceMotion: boolean;
  /** Pose khusus, mis. `cheer` untuk layar sesi selesai. */
  pose?: BelPoseName;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<BelApi | null>(null);
  const [initial] = useState(() => ({ reduceMotion, pose }));
  const [waving, setWaving] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const host = hostRef.current;
    if (!host) return;

    host.innerHTML = PHYSIQ_BEL_RIG_SVG;
    const svg = host.querySelector('svg');
    if (!svg) return;
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.display = 'block';

    const api = createBel(svg, {
      pose: initial.pose,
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
    apiRef.current?.setReducedMotion(reduceMotion);
  }, [reduceMotion]);

  // Native fallback cannot drive the inline rig, so keep the old wave image
  // swap for a short greeting before returning to the idle animation.
  useEffect(() => {
    if (Platform.OS === 'web' || reduceMotion || !greeting) {
      setWaving(false);
      return;
    }
    setWaving(true);
    const timer = setTimeout(() => setWaving(false), NATIVE_WAVE_MS);
    return () => clearTimeout(timer);
  }, [greeting, reduceMotion]);

  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    if (greeting && !reduceMotion) {
      void api.greet({ cycles: 3, then: 'idle' });
    } else {
      api.set(pose);
    }
  }, [greeting, pose, reduceMotion]);

  if (Platform.OS !== 'web') {
    const nativeSource = reduceMotion
      ? (NATIVE_STATIC_POSES[pose] ?? belIdleStatic)
      : waving
        ? belWaveAnimated
        : (NATIVE_ANIMATED_POSES[pose] ?? belIdleAnimated);
    return (
      <View style={{ width, height }} accessible={false}>
        <Image
          source={imageSource(nativeSource)}
          style={{ width, height }}
          resizeMode="contain"
          accessible={false}
        />
      </View>
    );
  }

  return (
    <View testID="hero-bel" style={{ width, height }} pointerEvents="none" accessible={false}>
      {createElement('div', {
        ref: hostRef,
        'aria-hidden': true,
        style: { width: '100%', height: '100%' },
      })}
    </View>
  );
}
