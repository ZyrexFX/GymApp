import {
  forwardRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import { Icon } from '@/shared/ui/Icon';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { webTransition } from '@/shared/motion/transitions';
import { colors, motion, radii, type } from '@/shared/theme/tokens';
import { AppText } from './AppText';
import { Pressable } from './Pressable';
import { webInputReset } from './styles';

export type TextFieldProps = TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
  required?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  showPasswordToggle?: boolean;
};

export const TextField = forwardRef<ComponentRef<typeof TextInput>, TextFieldProps>(function TextField(
  {
    label,
    error,
    hint,
    icon,
    required,
    containerStyle,
    showPasswordToggle = true,
    secureTextEntry,
    style,
    onFocus,
    onBlur,
    ...rest
  },
  ref,
) {
  const { t } = useI18n();
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const isPassword = Boolean(secureTextEntry);
  const shouldHide = isPassword && !visible;

  return (
    <View style={[styles.container, containerStyle]}>
      <View style={styles.labelRow}>
        <AppText variant="smallStrong">
          {label}
          {required ? (
            <AppText variant="smallStrong" tone="primary">
              {' *'}
            </AppText>
          ) : null}
        </AppText>
      </View>

      <View
        style={[
          styles.inputWrap,
          rest.multiline && styles.multilineWrap,
          focused && styles.focused,
          error ? styles.errorBorder : null,
          webTransition(['background-color', 'border-color', 'box-shadow'], motion.base),
        ]}
      >
        {icon ? <View style={styles.leftIcon}>{icon}</View> : null}
        <TextInput
          ref={ref}
          {...rest}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          secureTextEntry={shouldHide}
          placeholderTextColor={colors.textDim}
          selectionColor={colors.primary}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            webInputReset,
            rest.multiline && styles.multilineInput,
            style,
          ]}
        />
        {isPassword && showPasswordToggle ? (
          <Pressable
            onPress={() => setVisible((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel={visible ? t('common.hidePassword') : t('common.showPassword')}
            hitSlop={2}
            style={({ pressed }) => [
              styles.toggle,
              pressed && { backgroundColor: colors.surfaceRaised },
            ]}
          >
            {visible ? (
              <Icon name="eye-off" size={19} color={colors.textMuted} strokeWidth={2} />
            ) : (
              <Icon name="eye" size={19} color={colors.textMuted} strokeWidth={2} />
            )}
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <View style={styles.messageRow} accessibilityLiveRegion="polite">
          <Icon name="alert-circle" size={14} color={colors.dangerSoft} strokeWidth={2} />
          <AppText variant="tiny" style={styles.errorText}>
            {error}
          </AppText>
        </View>
      ) : hint ? (
        <AppText variant="tiny">{hint}</AppText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 7,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
    paddingHorizontal: 14,
  },
  multilineWrap: {
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  focused: {
    borderColor: colors.primary,
  },
  errorBorder: {
    borderColor: colors.danger,
  },
  leftIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontFamily: type.body.fontFamily,
    fontSize: 16,
    lineHeight: 22,
    paddingVertical: 14,
    minWidth: 0,
  },
  multilineInput: {
    paddingVertical: 0,
    minHeight: 84,
    textAlignVertical: 'top',
  },
  toggle: {
    width: 44,
    height: 44,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  errorText: {
    color: colors.dangerSoft,
    flex: 1,
  },
});
