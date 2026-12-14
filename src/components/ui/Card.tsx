import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { PressableScale } from './PressableScale';

export type CardProps = {
  children: ReactNode;
  /** `raised` for cards nested inside another card. `accent` for the primary call to action. */
  tone?: 'default' | 'raised' | 'accent';
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

const BG = {
  default: colors.surface,
  raised: colors.surface2,
  accent: colors.accentSoft,
} as const;

export function Card({
  children,
  tone = 'default',
  onPress,
  accessibilityLabel,
  style,
}: CardProps) {
  const cardStyle = [
    styles.base,
    { backgroundColor: BG[tone] },
    tone === 'accent' && styles.accentBorder,
    style,
  ];

  if (onPress) {
    return (
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        activeScale={0.985}
        style={cardStyle}
      >
        {children}
      </PressableScale>
    );
  }
  return <View style={cardStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  accentBorder: { borderColor: colors.accent },
});
