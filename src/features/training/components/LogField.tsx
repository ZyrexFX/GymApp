import { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { colors, fonts, radii } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { webInputReset } from '@/shared/ui/styles';

/**
 * Field ringkas untuk jurnal latihan: label kecil, nilai besar, unit di kanan.
 * Berbeda dari TextField karena tidak memakai label di atas kotak.
 */
export function LogField({
  label,
  value,
  onChangeText,
  unit,
  placeholder,
  error,
  containerStyle,
  accessibilityLabel,
  ...rest
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  unit?: string;
  placeholder?: string;
  error?: string;
  containerStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
} & Pick<TextInputProps, 'keyboardType' | 'inputMode' | 'maxLength'>) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={containerStyle}>
      <View
        style={[
          styles.box,
          focused && styles.boxFocused,
          error ? styles.boxError : null,
        ]}
      >
        <AppText variant="tiny" style={styles.label} numberOfLines={1}>
          {label}
        </AppText>
        <View style={styles.valueRow}>
          <TextInput
            {...rest}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={colors.textDim}
            accessibilityLabel={accessibilityLabel ?? label}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={[styles.input, webInputReset]}
          />
          {unit ? (
            <AppText variant="tiny" style={styles.unit}>
              {unit}
            </AppText>
          ) : null}
        </View>
      </View>
      {error ? (
        <AppText variant="tiny" tone="danger" style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: 62,
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: colors.surfaceRaised,
  },
  boxFocused: {
    borderColor: colors.primary,
  },
  boxError: {
    borderColor: colors.danger,
  },
  label: {
    fontSize: 11,
    lineHeight: 15,
    color: colors.textMuted,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    padding: 0,
    fontFamily: fonts.bodyBold,
    fontSize: 18,
    lineHeight: 24,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    paddingBottom: 2,
    fontSize: 12,
    color: colors.textMuted,
  },
  error: {
    marginTop: 4,
  },
});
