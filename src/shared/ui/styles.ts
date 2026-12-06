import { Platform, type ViewStyle } from 'react-native';

import { colors } from '@/shared/theme/tokens';

export const focusRing =
  Platform.OS === 'web'
    ? ({
        outlineStyle: 'solid',
        outlineWidth: 2,
        outlineColor: colors.focus,
        outlineOffset: 2,
      } as unknown as ViewStyle)
    : null;

export const webInputReset =
  Platform.OS === 'web'
    ? ({
        outlineStyle: 'none',
      } as unknown as ViewStyle)
    : null;

export const webNotSelectable =
  Platform.OS === 'web'
    ? ({
        userSelect: 'none',
      } as unknown as ViewStyle)
    : null;
