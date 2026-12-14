import { ChevronRight } from 'lucide-react-native';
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
};

export const ExerciseRow = memo(function ExerciseRow({ exercise, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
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
      <ChevronRight size={18} color={colors.textFaint} />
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
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
});
