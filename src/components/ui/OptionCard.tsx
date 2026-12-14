import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { haptics } from '@/services/haptics';
import { colors, radius, spacing, touch } from '@/theme';

import { AppText } from './AppText';

export type OptionCardProps = {
  label: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
};

/** Large single-choice row with title and description. */
export function OptionCard({ label, description, selected, onPress }: OptionCardProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={[styles.card, selected && styles.selected]}
    >
      <View style={styles.text}>
        <AppText variant="bodyStrong">{label}</AppText>
        {description ? (
          <AppText variant="caption" color="textMuted">
            {description}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.check, selected && styles.checkOn]}>
        {selected ? <Check size={16} color={colors.onAccent} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: touch.large,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selected: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  text: { flex: 1, gap: spacing.xxs },
  check: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
});
