import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { addDays, fromLocalDateKey, toLocalDateKey } from '@/utils/dates';
import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

const LONG = new Intl.DateTimeFormat('es-ES', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export type DateStepperProps = {
  label: string;
  /** Local `YYYY-MM-DD`. */
  value: string;
  onChange: (value: string) => void;
  /** Latest selectable day (defaults to today: no future entries). */
  max?: string;
};

/** Day picker with ‹ › buttons; enough to back-date an entry without a native picker. */
export function DateStepper({ label, value, onChange, max = toLocalDateKey() }: DateStepperProps) {
  const date = fromLocalDateKey(value);
  const shift = (days: number) => {
    const next = toLocalDateKey(addDays(date, days));
    if (next <= max) onChange(next);
  };
  const isToday = value === toLocalDateKey();
  return (
    <View style={styles.wrap}>
      <AppText variant="label" color="textMuted">
        {label}
      </AppText>
      <View
        style={styles.row}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: LONG.format(date) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => shift(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        <IconButton icon={ChevronLeft} label="Día anterior" onPress={() => shift(-1)} />
        <View style={styles.center}>
          <AppText variant="bodyStrong">{LONG.format(date)}</AppText>
          {isToday ? (
            <AppText variant="caption" color="accent">
              Hoy
            </AppText>
          ) : null}
        </View>
        <IconButton
          icon={ChevronRight}
          label="Día siguiente"
          onPress={() => shift(1)}
          disabled={value >= max}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  center: { flex: 1, alignItems: 'center' },
});
