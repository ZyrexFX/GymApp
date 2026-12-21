import { KeyboardAvoidingView, Modal, Platform, StyleSheet, View } from 'react-native';
import { Icon } from '@/shared/ui/Icon';
import type { ReactNode } from 'react';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { Pressable } from './Pressable';

export function Dialog({
  visible,
  title,
  subtitle,
  onClose,
  children,
  footer,
  dismissible = true,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  dismissible?: boolean;
}) {
  const { t } = useI18n();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (dismissible) onClose();
      }}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (dismissible) onClose();
          }}
          accessibilityRole="button"
          accessibilityLabel={t('common.dismiss')}
          motionScale={1}
          motionHover={false}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.center}
          pointerEvents="box-none"
        >
          <View accessibilityViewIsModal importantForAccessibility="yes" style={styles.card}>
            <View style={styles.header}>
              <View style={styles.titleWrap}>
                <AppText variant="h3">{title}</AppText>
                {subtitle ? <AppText variant="tiny">{subtitle}</AppText> : null}
              </View>
              <Pressable
                onPress={onClose}
                disabled={!dismissible}
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
                style={({ pressed }) => [
                  styles.close,
                  pressed && { backgroundColor: colors.surfaceSunken },
                ]}
              >
                <Icon name="close" size={20} color={colors.textMuted} strokeWidth={2} />
              </Pressable>
            </View>
            {children}
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgGlow,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleWrap: {
    flex: 1,
    gap: 4,
  },
  close: {
    width: 44,
    height: 44,
    marginTop: -8,
    marginRight: -12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
