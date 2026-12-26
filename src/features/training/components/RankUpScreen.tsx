import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, ScrollView, StyleSheet, View } from 'react-native';

import { HeroBel } from '@/features/home/components/HeroBel';
import { rankDivisionLabel } from '@/features/rank/lib/rankDivisions';
import { rankShieldIcon } from '@/features/rank/lib/rankIcons';
import { formatRatioCompact, tierPalette } from '@/features/rank/lib/rankPresentation';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { formatNumber, formatWeight } from '@/shared/i18n/format';
import { useReduceMotion } from '@/shared/motion/ReduceMotionProvider';
import { colors, fonts, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Icon } from '@/shared/ui/Icon';
import { rankUpMessage } from '../lib/rankUpMessage';
import type { WorkoutRankUp, WorkoutTripleGold } from '../lib/workoutSummary';

const EASE_OUT = Easing.out(Easing.cubic);
const EASE_IN = Easing.in(Easing.cubic);

/**
 * Full-screen division rank-up transition. The old shield appears, shrinks
 * away, then the new shield expands with an aura burst. Text and mascot only
 * reveal after the new rank lands, fading up from below and bouncing once.
 */
export function RankUpScreen({
  visible,
  rankUp,
  tripleGold,
  onDone,
}: {
  visible: boolean;
  rankUp: WorkoutRankUp;
  tripleGold?: WorkoutTripleGold | null;
  onDone: () => void;
}) {
  const { t, locale } = useI18n();
  const { reduceMotion } = useReduceMotion();
  const [replayKey, setReplayKey] = useState(0);

  const [oldOpacity] = useState(() => new Animated.Value(0));
  const [oldScale] = useState(() => new Animated.Value(0.82));
  const [newOpacity] = useState(() => new Animated.Value(0));
  const [newScale] = useState(() => new Animated.Value(0.18));
  const [auraOpacity] = useState(() => new Animated.Value(0));
  const [auraScale] = useState(() => new Animated.Value(0.35));
  const [topOpacity] = useState(() => new Animated.Value(0));
  const [topY] = useState(() => new Animated.Value(16));
  const [topBounce] = useState(() => new Animated.Value(0));
  const [textOpacity] = useState(() => new Animated.Value(0));
  const [textY] = useState(() => new Animated.Value(30));
  const [textBounce] = useState(() => new Animated.Value(0));
  const [actionsOpacity] = useState(() => new Animated.Value(0));
  const [actionsY] = useState(() => new Animated.Value(22));

  useEffect(() => {
    if (!visible) return;

    oldOpacity.setValue(0);
    oldScale.setValue(0.82);
    newOpacity.setValue(0);
    newScale.setValue(0.18);
    auraOpacity.setValue(0);
    auraScale.setValue(0.35);
    topOpacity.setValue(0);
    topY.setValue(16);
    topBounce.setValue(0);
    textOpacity.setValue(0);
    textY.setValue(30);
    textBounce.setValue(0);
    actionsOpacity.setValue(0);
    actionsY.setValue(22);

    if (reduceMotion) {
      newOpacity.setValue(1);
      newScale.setValue(1);
      topOpacity.setValue(1);
      topY.setValue(0);
      textOpacity.setValue(1);
      textY.setValue(0);
      actionsOpacity.setValue(1);
      actionsY.setValue(0);
      return;
    }

    const steps: Animated.CompositeAnimation[] = [];

    if (rankUp.fromTier) {
      steps.push(
        Animated.parallel([
          Animated.timing(oldOpacity, {
            toValue: 1,
            duration: 150,
            easing: EASE_OUT,
            useNativeDriver: false,
          }),
          Animated.timing(oldScale, {
            toValue: 1,
            duration: 180,
            easing: EASE_OUT,
            useNativeDriver: false,
          }),
        ]),
        Animated.delay(200),
        Animated.parallel([
          Animated.timing(oldOpacity, {
            toValue: 0,
            duration: 160,
            easing: EASE_IN,
            useNativeDriver: false,
          }),
          Animated.timing(oldScale, {
            toValue: 0.14,
            duration: 190,
            easing: EASE_IN,
            useNativeDriver: false,
          }),
        ]),
      );
    }

    steps.push(
      Animated.parallel([
        Animated.timing(newOpacity, {
          toValue: 1,
          duration: 120,
          easing: EASE_OUT,
          useNativeDriver: false,
        }),
        Animated.sequence([
          Animated.timing(newScale, {
            toValue: 1.14,
            duration: 300,
            easing: EASE_OUT,
            useNativeDriver: false,
          }),
          Animated.timing(newScale, {
            toValue: 1,
            duration: 160,
            easing: EASE_IN,
            useNativeDriver: false,
          }),
        ]),
        Animated.sequence([
          Animated.timing(auraOpacity, {
            toValue: 0.95,
            duration: 130,
            easing: EASE_OUT,
            useNativeDriver: false,
          }),
          Animated.timing(auraOpacity, {
            toValue: 0,
            duration: 420,
            easing: EASE_OUT,
            useNativeDriver: false,
          }),
        ]),
        Animated.timing(auraScale, {
          toValue: 1.6,
          duration: 520,
          easing: EASE_OUT,
          useNativeDriver: false,
        }),
      ]),
      Animated.delay(40),
      Animated.parallel([
        Animated.timing(topOpacity, {
          toValue: 1,
          duration: 280,
          easing: EASE_OUT,
          useNativeDriver: false,
        }),
        Animated.timing(topY, {
          toValue: 0,
          duration: 360,
          easing: EASE_OUT,
          useNativeDriver: false,
        }),
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 300,
          easing: EASE_OUT,
          useNativeDriver: false,
        }),
        Animated.timing(textY, {
          toValue: 0,
          duration: 420,
          easing: EASE_OUT,
          useNativeDriver: false,
        }),
        Animated.timing(actionsOpacity, {
          toValue: 1,
          duration: 300,
          easing: EASE_OUT,
          useNativeDriver: false,
        }),
        Animated.timing(actionsY, {
          toValue: 0,
          duration: 420,
          easing: EASE_OUT,
          useNativeDriver: false,
        }),
      ]),
      Animated.parallel([
        Animated.sequence([
          Animated.timing(topBounce, {
            toValue: -10,
            duration: 140,
            easing: EASE_OUT,
            useNativeDriver: false,
          }),
          Animated.spring(topBounce, {
            toValue: 0,
            friction: 5,
            tension: 150,
            useNativeDriver: false,
          }),
        ]),
        Animated.sequence([
          Animated.timing(textBounce, {
            toValue: -6,
            duration: 130,
            easing: EASE_OUT,
            useNativeDriver: false,
          }),
          Animated.spring(textBounce, {
            toValue: 0,
            friction: 5,
            tension: 150,
            useNativeDriver: false,
          }),
        ]),
      ]),
    );

    const animation = Animated.sequence(steps);
    animation.start();
    return () => {
      animation.stop();
    };
  }, [
    actionsOpacity,
    actionsY,
    auraOpacity,
    auraScale,
    newOpacity,
    newScale,
    oldOpacity,
    oldScale,
    reduceMotion,
    rankUp.fromTier,
    replayKey,
    textBounce,
    textOpacity,
    textY,
    topBounce,
    topOpacity,
    topY,
    visible,
  ]);

  const liftName = t(`rank.lifts.${rankUp.lift}`);
  const shortLiftName = t(`training.rankUp.shortLift.${rankUp.lift}`);
  const toDivision = rankUp.toDivision ?? null;
  const fromDivision = rankUp.fromDivision ?? null;
  const toRankLabel = rankDivisionLabel(rankUp.toTier, toDivision);
  const fromRankLabel = rankUp.fromTier ? rankDivisionLabel(rankUp.fromTier, fromDivision) : null;
  const toAccent = tierPalette(rankUp.toTier).accent;
  const ratioLabel =
    typeof rankUp.ratio === 'number' ? formatRatioCompact(rankUp.ratio, locale) : '-';
  const e1rmLabel = typeof rankUp.e1rmKg === 'number' ? formatWeight(rankUp.e1rmKg, locale) : '-';
  const sourceSet =
    typeof rankUp.weightKg === 'number' && typeof rankUp.reps === 'number'
      ? t('training.rankUp.setValue', {
          weight: formatWeight(rankUp.weightKg, locale),
          reps: formatNumber(rankUp.reps, locale),
        })
      : null;
  const sourceLine = sourceSet
    ? fromRankLabel
      ? t('training.rankUp.sourceLine', { from: fromRankLabel, set: sourceSet })
      : t('training.rankUp.sourceLineFirst', { set: sourceSet })
    : null;
  const message = rankUpMessage({
    t,
    rankUp,
    tripleGold,
    liftName,
    shortLiftName,
    toRankLabel,
  });

  const topTransform = {
    transform: [{ translateY: Animated.add(topY, topBounce) }],
  };
  const textTransform = {
    transform: [{ translateY: Animated.add(textY, textBounce) }],
  };
  const actionsTransform = { transform: [{ translateY: actionsY }] };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDone}
    >
      <View style={styles.overlay}>
        <ScrollView
          style={styles.fill}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View accessibilityViewIsModal importantForAccessibility="yes" style={styles.screen}>
            <Animated.View style={[styles.top, { opacity: topOpacity }, topTransform]}>
              <View style={styles.mascotStage}>
                <View style={styles.mascotGlow} />
                <HeroBel
                  greeting={false}
                  pose="cheer"
                  width={156}
                  height={156}
                  reduceMotion={reduceMotion}
                />
                <View style={styles.sparkleLeft}>
                  <Icon name="star" size={15} color={colors.primary} strokeWidth={2} />
                </View>
                <View style={styles.sparkleRight}>
                  <Icon name="star" size={18} color={colors.primary} strokeWidth={2} />
                </View>
              </View>
              <AppText variant="smallStrong" tone="primary" align="center">
                {t('training.rankUp.eyebrow')}
              </AppText>
              <AppText style={styles.liftTitle} align="center">
                {liftName}
              </AppText>
            </Animated.View>

            <View style={styles.shieldStage}>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.aura,
                  {
                    opacity: auraOpacity,
                    transform: [{ scale: auraScale }],
                  },
                ]}
              >
                <View style={[styles.auraRing, { borderColor: toAccent }]} />
                {[0, 45, 90, 135].map((angle) => (
                  <View
                    key={angle}
                    style={[
                      styles.auraRay,
                      { backgroundColor: toAccent, transform: [{ rotate: `${angle}deg` }] },
                    ]}
                  />
                ))}
              </Animated.View>

              {rankUp.fromTier ? (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.oldShield,
                    {
                      opacity: oldOpacity,
                      transform: [{ scale: oldScale }],
                    },
                  ]}
                >
                  <Icon name={rankShieldIcon(rankUp.fromTier, fromDivision ?? 1)} size={132} />
                </Animated.View>
              ) : null}

              <Animated.View
                pointerEvents="none"
                style={[
                  styles.newShield,
                  {
                    opacity: newOpacity,
                    transform: [{ scale: newScale }],
                  },
                ]}
              >
                <Icon name={rankShieldIcon(rankUp.toTier, toDivision ?? 1)} size={166} />
              </Animated.View>
            </View>

            <Animated.View style={[styles.bottom, { opacity: textOpacity }, textTransform]}>
              <AppText style={[styles.rankTitle, { color: toAccent }]} align="center">
                {toRankLabel}
              </AppText>
              <AppText style={styles.ratioLine} align="center">
                {t('training.rankUp.ratioLine', {
                  ratio: ratioLabel,
                  e1rm: e1rmLabel,
                })}
              </AppText>
              {sourceLine ? (
                <AppText variant="small" tone="muted" align="center">
                  {sourceLine}
                </AppText>
              ) : null}

              <View style={styles.messageBox}>
                <AppText style={styles.messageText} align="center">
                  {message}
                </AppText>
              </View>
            </Animated.View>

            <Animated.View style={[styles.actions, { opacity: actionsOpacity }, actionsTransform]}>
              <Button
                label={t('training.rankUp.done')}
                onPress={onDone}
                fullWidth
                style={styles.primaryButton}
                testID="rank-up-done"
              />
              <View style={styles.secondaryRow}>
                <Button
                  label={t('training.rankUp.replay')}
                  onPress={() => setReplayKey((current) => current + 1)}
                  variant="secondary"
                  fullWidth
                  style={styles.secondaryButton}
                  testID="rank-up-replay"
                />
              </View>
            </Animated.View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  fill: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  screen: {
    width: '100%',
    maxWidth: 460,
    alignItems: 'center',
    gap: spacing.sm,
  },
  top: {
    alignItems: 'center',
    gap: 2,
  },
  mascotStage: {
    width: 168,
    height: 148,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxs,
  },
  mascotGlow: {
    position: 'absolute',
    width: 128,
    height: 128,
    borderRadius: radii.pill,
    backgroundColor: colors.limeSurfaceSoft,
    opacity: 0.8,
  },
  sparkleLeft: {
    position: 'absolute',
    top: 18,
    left: 6,
  },
  sparkleRight: {
    position: 'absolute',
    top: 22,
    right: 4,
  },
  liftTitle: {
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: -1,
    color: colors.text,
  },
  shieldStage: {
    width: '100%',
    height: 188,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aura: {
    position: 'absolute',
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  auraRing: {
    position: 'absolute',
    width: 148,
    height: 148,
    borderRadius: 74,
    borderWidth: 3,
  },
  auraRay: {
    position: 'absolute',
    width: 3,
    height: 204,
    borderRadius: radii.pill,
    opacity: 0.65,
  },
  oldShield: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newShield: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: {
    width: '100%',
    alignItems: 'center',
    gap: 4,
  },
  rankTitle: {
    fontFamily: fonts.display,
    fontSize: 56,
    lineHeight: 60,
    letterSpacing: -1.6,
  },
  ratioLine: {
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    lineHeight: 23,
    color: colors.text,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  messageBox: {
    width: '100%',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.22)',
    backgroundColor: colors.limeSurfaceSoft,
  },
  messageText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  actions: {
    width: '100%',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  primaryButton: {
    borderRadius: radii.pill,
    minHeight: 56,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  secondaryButton: {
    flex: 1,
    borderRadius: radii.pill,
    backgroundColor: colors.transparent,
    borderColor: colors.borderStrong,
  },
});
