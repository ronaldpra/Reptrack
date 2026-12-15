import { Minus, Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

export type StepperProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  /** Display formatter, e.g. seconds → "1:30". */
  format?: (value: number) => string;
  error?: string;
};

/** Large −/+ control for small integers; easy to use mid-workout. */
export function Stepper({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  format = String,
  error,
}: StepperProps) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  return (
    <View style={styles.wrap}>
      <AppText variant="label" color="textMuted">
        {label}
      </AppText>
      <View
        style={[styles.row, error ? styles.rowError : null]}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: format(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) =>
          set(value + (e.nativeEvent.actionName === 'increment' ? step : -step))
        }
      >
        <IconButton
          icon={Minus}
          label={`Reducir ${label}`}
          onPress={() => set(value - step)}
          disabled={value <= min}
        />
        <AppText variant="number" style={styles.value}>
          {format(value)}
        </AppText>
        <IconButton
          icon={Plus}
          label={`Aumentar ${label}`}
          onPress={() => set(value + step)}
          disabled={value >= max}
        />
      </View>
      {error ? (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs, flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowError: { borderColor: colors.danger },
  value: { fontSize: 22, lineHeight: 28 },
});
