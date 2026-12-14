import { useRouter } from 'expo-router';
import { Icon } from '@/shared/ui/Icon';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/shared/auth/AuthProvider';
import { useBodyWeight } from '@/features/training/hooks/useBodyWeight';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { toLocalDateString } from '@/shared/i18n/format';
import { onboardingErrorKey } from '@/shared/lib/auth-errors';
import {
  deviceTimeZone,
  isAdult,
  isValidTimeZone,
  parseBirthDate,
  splitIsoDate,
} from '@/shared/lib/date';
import { parseHeightCm, parseWeightKg } from '@/shared/lib/number';
import { supabase } from '@/shared/supabase/client';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Checkbox } from '@/shared/ui/Checkbox';
import { ChoiceGroup } from '@/shared/ui/ChoiceGroup';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { LanguageToggle } from '@/shared/ui/LanguageToggle';
import { Logo } from '@/shared/ui/Logo';
import { ProgressBar } from '@/shared/ui/ProgressBar';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { TextField } from '@/shared/ui/TextField';

const STEP_KEYS = ['about', 'body', 'goal', 'privacy'] as const;
const TOTAL_STEPS = STEP_KEYS.length;

export default function OnboardingScreen() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { profile, refreshProfile, updateProfile } = useAuth();
  const { latest } = useBodyWeight();

  const initialBirth = splitIsoDate(profile?.birth_date);
  const [step, setStep] = useState(0);
  const [day, setDay] = useState(initialBirth.day);
  const [month, setMonth] = useState(initialBirth.month);
  const [year, setYear] = useState(initialBirth.year);
  const [gender, setGender] = useState<string | null>(profile?.gender ?? null);
  const [height, setHeight] = useState(profile?.height_cm ? String(profile.height_cm) : '');
  const [weight, setWeight] = useState(latest ? String(latest.weight_kg) : '');
  const [activity, setActivity] = useState<string | null>(profile?.activity_level ?? null);
  const [goal, setGoal] = useState<string | null>(profile?.goal ?? null);
  const [timezone, setTimezone] = useState(profile?.timezone || deviceTimeZone());
  const [healthAnswer, setHealthAnswer] = useState<'yes' | 'no' | null>(
    profile?.health_flags ? 'yes' : 'no',
  );
  const [ageConsent, setAgeConsent] = useState(false);
  const [healthConsent, setHealthConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const birthDate = useMemo(() => parseBirthDate(day, month, year), [day, month, year]);
  const heightValue = parseHeightCm(height);
  const weightValue = parseWeightKg(weight);
  const stepKey = STEP_KEYS[step];
  const progress = (step + 1) / TOTAL_STEPS;

  function validateStep(index: number): string | null {
    if (index === 0) {
      if (!birthDate) return t('onboarding.errors.birthDate');
      if (!isAdult(birthDate)) return t('onboarding.errors.age');
      if (!gender) return t('onboarding.errors.gender');
    }
    if (index === 1) {
      if (heightValue === null) return t('onboarding.errors.height');
      if (weightValue === null) return t('onboarding.errors.weight');
      if (!activity) return t('onboarding.errors.activity');
      if (!timezone.trim() || !isValidTimeZone(timezone.trim())) {
        return t('onboarding.errors.timezone');
      }
    }
    if (index === 2) {
      if (!goal) return t('onboarding.errors.goal');
    }
    return null;
  }

  function next() {
    const message = validateStep(step);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setStep((current) => Math.min(current + 1, TOTAL_STEPS - 1));
  }

  function back() {
    setError(null);
    setStep((current) => Math.max(current - 1, 0));
  }

  async function finish() {
    if (!ageConsent || !healthConsent) {
      setError(t('onboarding.errors.consent'));
      return;
    }
    if (!birthDate || !gender || heightValue === null || weightValue === null || !activity || !goal) {
      setError(t('onboarding.errors.save'));
      return;
    }
    if (!supabase) {
      setError(t('errors.notConfigured'));
      return;
    }

    const now = new Date();
    const zone = timezone.trim();
    setSaving(true);
    setError(null);

    const { error: rpcError } = await supabase.rpc('complete_onboarding', {
      p_gender: gender,
      p_birth_date: birthDate,
      p_height_cm: heightValue,
      p_weight_kg: weightValue,
      p_activity_level: activity,
      p_goal: goal,
      p_timezone: zone,
      p_health_flags: healthAnswer === 'yes',
      p_health_consent: true,
      p_local_date: toLocalDateString(now, zone),
      p_recorded_at: now.toISOString(),
    });

    if (rpcError) {
      setSaving(false);
      setError(t(onboardingErrorKey(rpcError)));
      return;
    }

    await refreshProfile();
    await updateProfile({ locale });
    setSaving(false);
    router.replace('/');
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inner}>
          <View style={styles.topBar}>
            <Logo size={30} wordmarkSize={23} />
            <LanguageToggle />
          </View>

          <View style={styles.progressBlock}>
            <View style={styles.progressLabels}>
              <AppText variant="eyebrow">
                {t('onboarding.step', { current: step + 1, total: TOTAL_STEPS })}
              </AppText>
              <AppText variant="tiny" tone="dim">
                {t(`onboarding.steps.${stepKey}`)}
              </AppText>
            </View>
            <ProgressBar value={progress} label={t('onboarding.stepOf', { current: step + 1, total: TOTAL_STEPS })} />
            <View style={styles.dots}>
              {STEP_KEYS.map((key, index) => (
                <View
                  key={key}
                  style={[
                    styles.dot,
                    index <= step && styles.dotActive,
                    index === step && styles.dotCurrent,
                  ]}
                />
              ))}
            </View>
          </View>

          <Card style={styles.card}>
            <View style={styles.heading}>
              <AppText variant="eyebrow">{t(`onboarding.${stepKey}.eyebrow`)}</AppText>
              <AppText variant="h2">{t(`onboarding.${stepKey}.title`)}</AppText>
              <AppText variant="small" style={styles.body}>
                {t(`onboarding.${stepKey}.body`)}
              </AppText>
            </View>

            {step === 0 ? (
              <View style={styles.stepContent}>
                <View style={styles.dateRow}>
                  <TextField
                    label={t('onboarding.fields.birthDay')}
                    value={day}
                    onChangeText={setDay}
                    placeholder="14"
                    keyboardType="number-pad"
                    maxLength={2}
                    containerStyle={styles.dateField}
                    required
                  />
                  <TextField
                    label={t('onboarding.fields.birthMonth')}
                    value={month}
                    onChangeText={setMonth}
                    placeholder="03"
                    keyboardType="number-pad"
                    maxLength={2}
                    containerStyle={styles.dateField}
                    required
                  />
                  <TextField
                    label={t('onboarding.fields.birthYear')}
                    value={year}
                    onChangeText={setYear}
                    placeholder="2001"
                    keyboardType="number-pad"
                    maxLength={4}
                    containerStyle={styles.yearField}
                    required
                  />
                </View>
                <AppText variant="tiny">{t('onboarding.fields.birthDate')}</AppText>

                <ChoiceGroup
                  label={t('onboarding.fields.gender')}
                  value={gender}
                  onChange={setGender}
                  options={[
                    { value: 'male', label: t('onboarding.fields.genderMale') },
                    { value: 'female', label: t('onboarding.fields.genderFemale') },
                    {
                      value: 'other',
                      label: t('onboarding.fields.genderOther'),
                      description: t('onboarding.fields.genderOtherNote'),
                    },
                  ]}
                  hint={t('onboarding.fields.genderHelper')}
                />
              </View>
            ) : null}

            {step === 1 ? (
              <View style={styles.stepContent}>
                <View style={styles.twoCol}>
                  <TextField
                    label={t('onboarding.fields.height')}
                    value={height}
                    onChangeText={setHeight}
                    placeholder={t('onboarding.fields.heightPlaceholder')}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    containerStyle={styles.flex1}
                    required
                  />
                  <TextField
                    label={t('onboarding.fields.weight')}
                    value={weight}
                    onChangeText={setWeight}
                    placeholder={t('onboarding.fields.weightPlaceholder')}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    containerStyle={styles.flex1}
                    required
                  />
                </View>

                <ChoiceGroup
                  label={t('onboarding.activity.label')}
                  value={activity}
                  onChange={setActivity}
                  hint={t('onboarding.activity.helper')}
                  options={[
                    {
                      value: 'sedentary',
                      label: t('onboarding.activity.sedentary'),
                      description: t('onboarding.activity.sedentaryDesc'),
                    },
                    {
                      value: 'light',
                      label: t('onboarding.activity.light'),
                      description: t('onboarding.activity.lightDesc'),
                    },
                    {
                      value: 'moderate',
                      label: t('onboarding.activity.moderate'),
                      description: t('onboarding.activity.moderateDesc'),
                    },
                    {
                      value: 'active',
                      label: t('onboarding.activity.active'),
                      description: t('onboarding.activity.activeDesc'),
                    },
                    {
                      value: 'very_active',
                      label: t('onboarding.activity.very_active'),
                      description: t('onboarding.activity.very_activeDesc'),
                    },
                  ]}
                />

                <TextField
                  label={t('onboarding.fields.timezone')}
                  value={timezone}
                  onChangeText={setTimezone}
                  autoCapitalize="none"
                  autoCorrect={false}
                  hint={t('onboarding.fields.timezoneHelper')}
                />
              </View>
            ) : null}

            {step === 2 ? (
              <ChoiceGroup
                label={t('onboarding.goals.label')}
                value={goal}
                onChange={setGoal}
                options={[
                  {
                    value: 'cutting',
                    label: t('onboarding.goals.cutting'),
                    description: t('onboarding.goals.cuttingDesc'),
                  },
                  {
                    value: 'maintenance',
                    label: t('onboarding.goals.maintenance'),
                    description: t('onboarding.goals.maintenanceDesc'),
                  },
                  {
                    value: 'bulking',
                    label: t('onboarding.goals.bulking'),
                    description: t('onboarding.goals.bulkingDesc'),
                  },
                ]}
              />
            ) : null}

            {step === 3 ? (
              <View style={styles.stepContent}>
                <View style={styles.healthBlock}>
                  <AppText variant="smallStrong">{t('onboarding.fields.healthQuestion')}</AppText>
                  <AppText variant="tiny">{t('onboarding.fields.healthHelper')}</AppText>
                  <SegmentedControl
                    label={t('onboarding.fields.healthQuestion')}
                    value={healthAnswer ?? ''}
                    onChange={(value) => setHealthAnswer(value === 'yes' ? 'yes' : 'no')}
                    options={[
                      { value: 'no', label: t('onboarding.fields.healthNo') },
                      { value: 'yes', label: t('onboarding.fields.healthYes') },
                    ]}
                    fullWidth
                  />
                </View>

                <View style={styles.consentBlock}>
                  <AppText variant="eyebrow" tone="dim">
                    {t('onboarding.consent.title')}
                  </AppText>
                  <Checkbox
                    checked={ageConsent}
                    onChange={setAgeConsent}
                    label={t('onboarding.consent.age')}
                  />
                  <Checkbox
                    checked={healthConsent}
                    onChange={setHealthConsent}
                    label={t('onboarding.consent.health')}
                  />
                </View>

                <View style={styles.legalRow}>
                  <Pressable
                    onPress={() => router.push('/legal/privacy')}
                    accessibilityRole="link"
                    style={styles.legalLink}
                  >
                    <AppText variant="tiny" tone="primarySoft">
                      {t('onboarding.consent.privacyLink')}
                    </AppText>
                  </Pressable>
                  <Pressable
                    onPress={() => router.push('/legal/terms')}
                    accessibilityRole="link"
                    style={styles.legalLink}
                  >
                    <AppText variant="tiny" tone="primarySoft">
                      {t('onboarding.consent.termsLink')}
                    </AppText>
                  </Pressable>
                </View>

                <View style={styles.privacyNote}>
                  <Icon name="check-circle" size={16} color={colors.accent} strokeWidth={2} />
                  <AppText variant="tiny" style={styles.privacyText}>
                    {t('onboarding.consent.note')}
                  </AppText>
                </View>
              </View>
            ) : null}

            {error ? <InlineNotice tone="danger" body={error} /> : null}

            <View style={styles.actions}>
              {step > 0 ? (
                <Button
                  label={t('onboarding.back')}
                  variant="ghost"
                  onPress={back}
                  disabled={saving}
                />
              ) : null}
              <View style={styles.spacer} />
              {step < TOTAL_STEPS - 1 ? (
                <Button label={t('onboarding.continue')} onPress={next} />
              ) : (
                <Button
                  label={saving ? t('onboarding.saving') : t('onboarding.finish')}
                  onPress={finish}
                  loading={saving}
                  disabled={saving}
                />
              )}
            </View>
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flexGrow: 1,
    padding: spacing.md,
  },
  inner: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    gap: spacing.lg,
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  progressBlock: {
    gap: spacing.xs,
  },
  progressLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
  },
  dot: {
    height: 4,
    flex: 1,
    borderRadius: 2,
    backgroundColor: colors.surfaceSunken,
  },
  dotActive: {
    backgroundColor: colors.primarySoft,
  },
  dotCurrent: {
    backgroundColor: colors.primary,
  },
  card: {
    gap: spacing.lg,
  },
  heading: {
    gap: 6,
  },
  body: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 23,
  },
  stepContent: {
    gap: spacing.lg,
  },
  dateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  dateField: {
    flex: 1,
    minWidth: 78,
  },
  yearField: {
    flex: 1.3,
    minWidth: 100,
  },
  twoCol: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex1: {
    flex: 1,
  },
  healthBlock: {
    gap: spacing.xs,
  },
  consentBlock: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  legalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: -spacing.sm,
  },
  legalLink: {
    minHeight: 32,
    justifyContent: 'center',
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: '#173325',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  privacyText: {
    flex: 1,
    color: colors.accentSoft,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  spacer: {
    flex: 1,
  },
});
