import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { ReactNode, Ref } from 'react';

import { layout, spacing } from '@/shared/theme/tokens';

export function useResponsive() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= layout.desktopBreakpoint;
  const isTablet = width >= 768;
  const gutter = isDesktop ? spacing.xl : isTablet ? spacing.lg : spacing.md;

  return { width, isDesktop, isTablet, gutter };
}

export function Screen({
  children,
  scroll = true,
  contentStyle,
  scrollRef,
  onScroll,
  overlay,
}: {
  children: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  scrollRef?: Ref<ScrollViewInstance>;
  /** Offset vertikal scroll untuk header/timer yang menempel di viewport. */
  onScroll?: (offsetY: number) => void;
  /** Lapisan di atas konten yang tidak ikut ter-scroll (mis. timer sticky). */
  overlay?: ReactNode;
}) {
  const { gutter } = useResponsive();

  const inner = (
    <View
      style={[
        styles.inner,
        {
          paddingHorizontal: gutter,
          maxWidth: layout.maxContentWidth + gutter * 2,
        },
        contentStyle,
      ]}
    >
      {children}
    </View>
  );

  const overlayLayer = overlay ? (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { paddingHorizontal: gutter }]}
      testID="screen-overlay"
    >
      <View pointerEvents="box-none" style={styles.overlayInner}>
        {overlay}
      </View>
    </View>
  ) : null;

  if (!scroll) {
    return (
      <View style={styles.fill}>
        {inner}
        {overlayLayer}
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onScroll={onScroll ? (event) => onScroll(event.nativeEvent.contentOffset.y) : undefined}
        scrollEventThrottle={onScroll ? 16 : undefined}
      >
        {inner}
      </ScrollView>
      {overlayLayer}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    alignSelf: 'center',
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  overlay: {
    position: 'absolute',
    top: spacing.xs,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 20,
  },
  overlayInner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
  },
});
