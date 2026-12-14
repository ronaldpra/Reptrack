import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

export type ScreenProps = {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  /** Element aligned to the right of the title (e.g. an IconButton). */
  headerRight?: ReactNode;
  /** Shows a back button left of the title. */
  onBack?: () => void;
  /** Disable when the screen renders its own virtualized list. */
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
};

/** Base layout for tab screens: safe-area aware, dark background, large title. */
export function Screen({
  children,
  title,
  subtitle,
  headerRight,
  onBack,
  scroll = true,
  contentStyle,
}: ScreenProps) {
  const insets = useSafeAreaInsets();

  const header = title ? (
    <View style={styles.header}>
      {onBack ? <IconButton icon={ArrowLeft} label="Volver" onPress={onBack} /> : null}
      <View style={styles.headerText}>
        {subtitle ? (
          <AppText variant="label" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
      </View>
      {headerRight}
    </View>
  ) : null;

  const padding = { paddingTop: insets.top + spacing.lg };

  if (!scroll) {
    return (
      <View style={[styles.root, padding]}>
        <View style={styles.gutter}>{header}</View>
        <View style={[styles.flex, contentStyle]}>{children}</View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.gutter, padding, styles.scrollContent, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {header}
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  gutter: { paddingHorizontal: spacing.lg },
  scrollContent: { paddingBottom: spacing.xxxl, gap: spacing.xl },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headerText: { flex: 1, gap: spacing.xxs },
});
