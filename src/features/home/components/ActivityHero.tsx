import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  PanResponder,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import type { DailyExpBreakdown } from '@/features/game/lib/dailyExp';
import { levelProgress } from '@/features/game/lib/gameSummary';
import type { GameSummary } from '@/features/game/types';
import {
  BEL_WAVE_MS,
  HERO_FADE_MS,
  HERO_IDLE_MS,
  HERO_SLIDE_MS,
  barbellTierForLevel,
  clampProgress,
  heroStageSize,
  snapSlide,
  type HeroSlideIndex,
} from '@/features/home/lib/hero';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber } from '@/shared/i18n/format';
import { imageSource } from '@/shared/lib/asset';
import { useReduceMotion } from '@/shared/motion/ReduceMotionProvider';
import { useAnimatedNumber } from '@/shared/motion/useAnimatedNumber';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { Icon } from '@/shared/ui/Icon';
import { Pressable } from '@/shared/ui/Pressable';
import { ProgressBar } from '@/shared/ui/ProgressBar';

import barbell1 from '@/shared/brand/home/hero-barbell-1.svg';
import barbell2 from '@/shared/brand/home/hero-barbell-2.svg';
import barbell3 from '@/shared/brand/home/hero-barbell-3.svg';
import barbell4 from '@/shared/brand/home/hero-barbell-4.svg';
import belIdleStatic from '@/shared/brand/mascot/poses/bel-idle.svg';
import belIdleAnimated from '@/shared/brand/mascot/animated/bel-idle.svg';
import belWaveAnimated from '@/shared/brand/mascot/animated/bel-wave.svg';

const BARBELL_SOURCES = {
  1: barbell1,
  2: barbell2,
  3: barbell3,
  4: barbell4,
} as const;

const SLIDE_BARBELL: HeroSlideIndex = 0;
const SLIDE_BEL: HeroSlideIndex = 1;
const DOT_STEP = 44;
const DOT_PILL_WIDTH = 20;

export function ActivityHero({
  summary,
  daily,
  isDesktop,
}: {
  summary: GameSummary | null;
  daily: DailyExpBreakdown;
  isDesktop: boolean;
}) {
  const { t, locale } = useI18n();
  const { reduceMotion } = useReduceMotion();
  const { width: viewportWidth } = useWindowDimensions();
  const level = summary?.currentLevel ?? 1;
  const progress = levelProgress(summary?.totalExp ?? 0, level);
  const streak = summary?.currentStreak ?? 0;
  const shownLevel = useAnimatedNumber(level, { animateOnMount: false });
  const shownCurrentExp = useAnimatedNumber(progress.currentExp);
  const shownSpanExp = useAnimatedNumber(progress.spanExp);
  const shownRemainingExp = useAnimatedNumber(progress.remainingExp);
  const shownStreak = useAnimatedNumber(streak, { animateOnMount: false });
  const shownBaseEarned = useAnimatedNumber(daily.baseExp);
  const shownBaseCap = useAnimatedNumber(daily.baseCap);
  const tier = barbellTierForLevel(level);
  const stage = heroStageSize(viewportWidth);
  const compactLevel = stage.width < 175;

  const [slide, setSlide] = useState<HeroSlideIndex>(SLIDE_BARBELL);
  const [belReady, setBelReady] = useState(false);
  const [belWaving, setBelWaving] = useState(false);

  const slideRef = useRef<HeroSlideIndex>(SLIDE_BARBELL);
  const [progressAnim] = useState(() => new Animated.Value(SLIDE_BARBELL));
  const [panHandlers, setPanHandlers] = useState<
    ReturnType<typeof PanResponder.create>['panHandlers'] | null
  >(null);
  const autoUsedRef = useRef(false);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragStartRef = useRef(0);

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const animateTo = useCallback(
    (target: HeroSlideIndex) => {
      Animated.timing(progressAnim, {
        toValue: target,
        duration: reduceMotion ? HERO_FADE_MS : HERO_SLIDE_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    },
    [progressAnim, reduceMotion],
  );

  const navigateTo = useCallback(
    (target: HeroSlideIndex, source: 'manual' | 'auto') => {
      if (source === 'manual') {
        autoUsedRef.current = true;
        clearIdleTimer();
      }
      slideRef.current = target;
      setSlide((current) => (current === target ? current : target));
      animateTo(target);
    },
    [animateTo, clearIdleTimer],
  );

  const scheduleIdle = useCallback(() => {
    clearIdleTimer();
    if (reduceMotion || autoUsedRef.current || slideRef.current !== SLIDE_BARBELL) return;
    idleTimerRef.current = setTimeout(() => {
      idleTimerRef.current = null;
      if (autoUsedRef.current || slideRef.current !== SLIDE_BARBELL) return;
      autoUsedRef.current = true;
      navigateTo(SLIDE_BEL, 'auto');
    }, HERO_IDLE_MS);
  }, [clearIdleTimer, navigateTo, reduceMotion]);

  // Load Bel after the first paint so the barbell slide never waits on it.
  useEffect(() => {
    const timer = setTimeout(() => setBelReady(true), 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!belReady) return;
    for (const asset of [belIdleStatic, belIdleAnimated, belWaveAnimated]) {
      try {
        const resolved = Image.resolveAssetSource(imageSource(asset));
        if (resolved?.uri && typeof Image.prefetch === 'function') {
          void Image.prefetch(resolved.uri).catch(() => undefined);
        }
      } catch {
        // Prefetch is an optimisation; the slide still loads on demand.
      }
    }
  }, [belReady]);

  // Each visit to home starts at the barbell, and only one automatic switch
  // to Bel is allowed per visit.
  useFocusEffect(
    useCallback(() => {
      autoUsedRef.current = false;
      slideRef.current = SLIDE_BARBELL;
      setSlide(SLIDE_BARBELL);
      progressAnim.stopAnimation();
      progressAnim.setValue(SLIDE_BARBELL);
      scheduleIdle();

      if (typeof window === 'undefined' || typeof document === 'undefined') {
        return () => clearIdleTimer();
      }

      const onActivity = () => scheduleIdle();
      window.addEventListener('pointerdown', onActivity, true);
      window.addEventListener('keydown', onActivity, true);
      window.addEventListener('wheel', onActivity, true);
      window.addEventListener('touchstart', onActivity, true);
      document.addEventListener('scroll', onActivity, true);

      return () => {
        window.removeEventListener('pointerdown', onActivity, true);
        window.removeEventListener('keydown', onActivity, true);
        window.removeEventListener('wheel', onActivity, true);
        window.removeEventListener('touchstart', onActivity, true);
        document.removeEventListener('scroll', onActivity, true);
        clearIdleTimer();
      };
    }, [clearIdleTimer, progressAnim, scheduleIdle]),
  );

  useEffect(() => {
    if (reduceMotion) clearIdleTimer();
  }, [clearIdleTimer, reduceMotion]);

  useEffect(() => {
    if (waveTimerRef.current !== null) {
      clearTimeout(waveTimerRef.current);
      waveTimerRef.current = null;
    }
    if (reduceMotion || slide !== SLIDE_BEL) {
      setBelWaving(false);
      return;
    }
    setBelWaving(true);
    waveTimerRef.current = setTimeout(() => {
      waveTimerRef.current = null;
      setBelWaving(false);
    }, BEL_WAVE_MS);
    return () => {
      if (waveTimerRef.current !== null) {
        clearTimeout(waveTimerRef.current);
        waveTimerRef.current = null;
      }
    };
  }, [reduceMotion, slide]);

  useEffect(
    () => () => {
      clearIdleTimer();
      if (waveTimerRef.current !== null) clearTimeout(waveTimerRef.current);
    },
    [clearIdleTimer],
  );

  useEffect(() => {
    if (reduceMotion) {
      setPanHandlers(null);
      return;
    }
    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_event, gesture) =>
        Math.abs(gesture.dx) > 6 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderGrant: () => {
        dragStartRef.current = slideRef.current;
        progressAnim.stopAnimation((value) => {
          dragStartRef.current = value;
        });
      },
      onPanResponderMove: (_event, gesture) => {
        const next = clampProgress(dragStartRef.current - gesture.dx / stage.width);
        progressAnim.setValue(next);
      },
      onPanResponderRelease: (_event, gesture) => {
        const target = snapSlide(slideRef.current, gesture.dx, gesture.vx, stage.width);
        navigateTo(target, 'manual');
      },
      onPanResponderTerminate: () => {
        navigateTo(slideRef.current, 'manual');
      },
    });
    setPanHandlers(responder.panHandlers);
    return () => setPanHandlers(null);
  }, [navigateTo, progressAnim, reduceMotion, stage.width]);

  const handleStagePress = useCallback(() => {
    navigateTo(slideRef.current === SLIDE_BARBELL ? SLIDE_BEL : SLIDE_BARBELL, 'manual');
  }, [navigateTo]);

  const barbellLabel = t('home.hero.barbellLabel', { tier });
  const belLabel = t('home.hero.belLabel');
  const activeLabel = slide === SLIDE_BARBELL ? barbellLabel : belLabel;
  const belSource = reduceMotion ? belIdleStatic : belWaving ? belWaveAnimated : belIdleAnimated;

  const translateX = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -stage.width],
  });
  const barbellOpacity = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const dotPillTranslateX = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, DOT_STEP],
  });
  const staticPillLeft = (DOT_STEP - DOT_PILL_WIDTH) / 2 + (slide === SLIDE_BEL ? DOT_STEP : 0);

  const barbellImage = (
    <Image
      source={imageSource(BARBELL_SOURCES[tier])}
      style={{ width: stage.barbellWidth, height: stage.height }}
      resizeMode="contain"
      accessible={false}
    />
  );
  const belImage = belReady ? (
    <Image
      source={imageSource(belSource)}
      style={{ width: stage.belWidth, height: stage.height }}
      resizeMode="contain"
      accessible={false}
    />
  ) : null;

  const stageView = (
    <View
      style={[styles.viewport, { width: stage.width, height: stage.height }]}
      {...(panHandlers ?? {})}
    >
      {reduceMotion ? (
        <>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.slideFill, { opacity: barbellOpacity }]}
          >
            {barbellImage}
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.slideFill, { opacity: progressAnim }]}
          >
            {belImage}
          </Animated.View>
        </>
      ) : (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.track,
            {
              width: stage.width * 2,
              height: stage.height,
              transform: [{ translateX }],
            },
          ]}
        >
          <View style={[styles.slide, { width: stage.width, height: stage.height }]}>
            {barbellImage}
          </View>
          <View style={[styles.slide, { width: stage.width, height: stage.height }]}>
            {belImage}
          </View>
        </Animated.View>
      )}

      <Pressable
        testID="hero-stage"
        onPress={handleStagePress}
        accessibilityRole="button"
        accessibilityLabel={activeLabel}
        accessibilityHint={t('home.hero.stageHint')}
        motionScale={1}
        motionHover={false}
        style={styles.stageTap}
      />
    </View>
  );

  const indicatorsView = (
    <View style={styles.dots}>
      {([SLIDE_BARBELL, SLIDE_BEL] as const).map((index) => {
        const active = slide === index;
        const label = index === SLIDE_BARBELL ? barbellLabel : belLabel;
        return (
          <Pressable
            key={index}
            testID={`hero-dot-${index}`}
            onPress={() => navigateTo(index, 'manual')}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: active }}
            aria-pressed={active}
            motionScale={1}
            motionHover={false}
            style={styles.dotButton}
          >
            <View style={styles.dotIdle} />
          </Pressable>
        );
      })}
      {reduceMotion ? (
        <View
          pointerEvents="none"
          testID="hero-dot-pill"
          style={[styles.dotPill, { left: staticPillLeft }]}
        />
      ) : (
        <Animated.View
          pointerEvents="none"
          testID="hero-dot-pill"
          style={[styles.dotPill, { transform: [{ translateX: dotPillTranslateX }] }]}
        />
      )}
    </View>
  );

  return (
    <Card tone="accent" padding="none" style={[styles.hero, isDesktop && styles.heroDesktop]}>
      <View style={[styles.main, isDesktop && styles.mainDesktop]}>
        <AppText variant="eyebrow">{t('home.hero.label')}</AppText>
        <AppText testID="hero-level" style={[styles.level, compactLevel && styles.levelCompact]}>
          {t('home.hero.level', { level: formatNumber(shownLevel, locale) })}
        </AppText>
        <AppText testID="hero-exp" variant="smallStrong" style={styles.expLine}>
          {t('home.hero.expProgress', {
            current: formatNumber(shownCurrentExp, locale),
            total: formatNumber(shownSpanExp, locale),
          })}
        </AppText>
        <View style={styles.barWrap}>
          <ProgressBar
            value={progress.ratio}
            height={10}
            label={t('home.hero.label')}
            testID="hero-exp-bar"
          />
        </View>
        <AppText testID="hero-remaining" variant="tiny" style={styles.remaining}>
          {t('home.hero.remaining', { exp: formatNumber(shownRemainingExp, locale) })}
        </AppText>
      </View>

      {!isDesktop ? (
        <View style={[styles.sideColumn, styles.mobileSide, { width: stage.width }]}>
          <View style={styles.chipRow}>
            <View style={styles.streakChip}>
              <Icon name="flame" size={15} color={colors.gold} strokeWidth={2} />
              <AppText style={styles.streakChipText}>
                {t('home.hero.streakDays', { days: formatNumber(shownStreak, locale) })}
              </AppText>
            </View>
          </View>
          {stageView}
          {indicatorsView}
        </View>
      ) : (
        <>
          <View style={styles.sidePanel}>
            <View style={styles.streakRow}>
              <Icon name="flame" size={16} color={colors.gold} strokeWidth={2} />
              <AppText variant="eyebrow" tone="primary">
                {t('home.hero.streakDays', { days: formatNumber(shownStreak, locale) })}
              </AppText>
            </View>
            <View style={styles.baseExp}>
              <AppText variant="tiny" tone="muted">
                {t('home.hero.baseExp')}
              </AppText>
              <AppText testID="hero-base-exp" variant="smallStrong" style={styles.baseExpValue}>
                {t('home.hero.baseExpValue', {
                  earned: formatNumber(shownBaseEarned, locale),
                  cap: formatNumber(shownBaseCap, locale),
                })}
              </AppText>
              <ProgressBar
                value={daily.baseExp / daily.baseCap}
                height={6}
                trackColor={colors.surfaceSunken}
                testID="hero-base-exp-bar"
              />
            </View>
          </View>
          <View style={[styles.sideColumn, { width: stage.width }]}>
            {stageView}
            {indicatorsView}
          </View>
        </>
      )}
    </Card>
  );
}

export function BaseExpCard({ daily }: { daily: DailyExpBreakdown }) {
  const { t, locale } = useI18n();
  const shownEarned = useAnimatedNumber(daily.baseExp);
  const shownCap = useAnimatedNumber(daily.baseCap);

  return (
    <Card tone="default" padding="md" style={styles.baseCard}>
      <View style={styles.baseCardHead}>
        <AppText variant="small" tone="muted">
          {t('home.hero.baseExp')}
        </AppText>
        <AppText testID="hero-base-exp" variant="smallStrong" tone="primary">
          {t('home.hero.baseExpValue', {
            earned: formatNumber(shownEarned, locale),
            cap: formatNumber(shownCap, locale),
          })}
        </AppText>
      </View>
      <ProgressBar value={daily.baseExp / daily.baseCap} height={8} testID="base-exp-bar" />
    </Card>
  );
}

const styles = StyleSheet.create({
  hero: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: spacing.lg,
    paddingLeft: spacing.lg,
    paddingRight: 0,
    paddingBottom: spacing.xs,
  },
  heroDesktop: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingBottom: spacing.lg,
  },
  main: {
    flex: 1,
    minWidth: 0,
    gap: 5,
    paddingRight: spacing.xs,
  },
  mainDesktop: {
    paddingRight: 0,
    gap: 6,
  },
  level: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 42,
    letterSpacing: -1.4,
    color: colors.text,
  },
  levelCompact: {
    fontSize: 32,
    lineHeight: 34,
  },
  expLine: {
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  barWrap: {
    width: '100%',
    maxWidth: 190,
    marginTop: 2,
  },
  remaining: {
    marginTop: 2,
  },
  sideColumn: {
    alignItems: 'center',
  },
  mobileSide: {
    gap: 2,
  },
  chipRow: {
    alignSelf: 'stretch',
    alignItems: 'flex-end',
    paddingRight: spacing.sm,
    paddingBottom: 2,
  },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.goldSurface,
    borderWidth: 1,
    borderColor: 'rgba(255, 209, 135, 0.28)',
  },
  streakChipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 15,
    color: colors.gold,
  },
  viewport: {
    overflow: 'hidden',
    alignSelf: 'flex-end',
  },
  track: {
    flexDirection: 'row',
  },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  slideFill: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageTap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radii.md,
  },
  dots: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotButton: {
    width: DOT_STEP,
    height: DOT_STEP,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  dotPill: {
    position: 'absolute',
    top: (DOT_STEP - 7) / 2,
    left: (DOT_STEP - DOT_PILL_WIDTH) / 2,
    width: DOT_PILL_WIDTH,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    zIndex: 1,
  },
  dotIdle: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.heroDotIdle,
  },
  sidePanel: {
    width: 236,
    flexShrink: 0,
    gap: spacing.sm,
    alignSelf: 'stretch',
    justifyContent: 'center',
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(15, 18, 19, 0.34)',
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.18)',
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  baseExp: {
    gap: 4,
  },
  baseExpValue: {
    fontVariant: ['tabular-nums'],
  },
  baseCard: {
    gap: spacing.xs,
  },
  baseCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
