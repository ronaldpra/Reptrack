import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import { haptics } from '@/services/haptics';
import { colors, radius, touch } from '@/theme';

import { PressableScale } from './PressableScale';

export type IconButtonProps = {
  icon: LucideIcon;
  /** Required: icon-only controls need a spoken label. */
  label: string;
  onPress: () => void;
  variant?: 'filled' | 'plain' | 'accent';
  size?: number;
  disabled?: boolean;
};

export function IconButton({
  icon: Icon,
  label,
  onPress,
  variant = 'filled',
  size = touch.min,
  disabled,
}: IconButtonProps) {
  const bg =
    variant === 'accent' ? colors.accent : variant === 'filled' ? colors.surface3 : 'transparent';
  const fg = variant === 'accent' ? colors.onAccent : colors.text;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={8}
      activeScale={0.92}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={[styles.base, { width: size, height: size, backgroundColor: bg }]}
    >
      <Icon size={Math.round(size * 0.45)} color={fg} strokeWidth={2.2} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
