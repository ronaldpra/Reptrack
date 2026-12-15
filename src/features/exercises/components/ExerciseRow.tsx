import { Check, ChevronRight } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { EQUIPMENT_LABELS, MUSCLE_LABELS } from '@/constants/labels';
import { colors, radius, spacing } from '@/theme';
import type { Exercise } from '@/types/models';

import { ExerciseThumb } from './ExerciseThumb';

type Props = {
  exercise: Exercise;
  onPress: (exercise: Exercise) => void;
  /** Picker mode: shows a checkbox instead of the chevron. */
  selected?: boolean;
};

export const ExerciseRow = memo(function ExerciseRow({ exercise, onPress, selected }: Props) {
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'checkbox'}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      accessibilityLabel={`${exercise.name}, ${MUSCLE_LABELS[exercise.primaryMuscle]}, ${EQUIPMENT_LABELS[exercise.equipment]}`}
      onPress={() => onPress(exercise)}
      android_ripple={{ color: colors.surface3 }}
      style={styles.row}
    >
      <ExerciseThumb imageUri={exercise.imageUri} />
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {exercise.name}
        </AppText>
        <View style={styles.meta}>
          <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.flex}>
            {MUSCLE_LABELS[exercise.primaryMuscle]} · {EQUIPMENT_LABELS[exercise.equipment]}
          </AppText>
          {exercise.isCustom ? (
            <View style={styles.badge}>
              <AppText variant="caption" color="accent">
                Propio
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
      {selected === undefined ? (
        <ChevronRight size={18} color={colors.textFaint} />
      ) : (
        <View style={[styles.check, selected && styles.checkOn]}>
          {selected ? <Check size={16} color={colors.onAccent} strokeWidth={3} /> : null}
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 72,
  },
  text: { flex: 1, gap: spacing.xxs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flexShrink: 1 },
  check: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
});
