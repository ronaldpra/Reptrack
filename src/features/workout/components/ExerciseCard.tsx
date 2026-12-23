import { MoreVertical, Plus, StickyNote } from 'lucide-react-native';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Card, IconButton, TextField } from '@/components/ui';
import type { Recommendation } from '@/features/progression/engine';
import { RecommendationBanner } from '@/features/progression/components/RecommendationBanner';
import { formatTargets } from '@/features/routines/targets';
import type { PreviousPerformance, SessionExercise } from '@/repositories/workouts';
import { colors, radius, spacing } from '@/theme';
import type { WeightUnit } from '@/types/domain';
import type { WorkoutSet } from '@/types/models';
import { fromLocalDateKey } from '@/utils/dates';

import { formatPreviousSet, suggestionFor } from '../setInput';
import { SetRow } from './SetRow';

const SHORT_DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

type Props = {
  exercise: SessionExercise;
  previous: PreviousPerformance | null | undefined;
  recommendation: Recommendation | undefined;
  unit: WeightUnit;
  onComplete: (
    exercise: SessionExercise,
    set: WorkoutSet,
    values: { weightKg: number; reps: number; rir: number | null },
  ) => void;
  onUncomplete: (set: WorkoutSet) => void;
  onSaveDraft: (
    set: WorkoutSet,
    values: { weightKg: number | null; reps: number | null; rir: number | null },
  ) => void;
  onOpenSetMenu: (set: WorkoutSet) => void;
  onOpenMenu: (exercise: SessionExercise) => void;
  onAddSet: (exercise: SessionExercise) => void;
  onSaveNotes: (exercise: SessionExercise, notes: string | null) => void;
  /** Confirmed by the user: fill pending sets with this load. */
  onApplyWeight: (exercise: SessionExercise, weightKg: number) => void;
};

export const ExerciseCard = memo(function ExerciseCard({
  exercise,
  previous,
  recommendation,
  unit,
  onComplete,
  onUncomplete,
  onSaveDraft,
  onOpenSetMenu,
  onOpenMenu,
  onAddSet,
  onSaveNotes,
  onApplyWeight,
}: Props) {
  const [notesOpen, setNotesOpen] = useState(!!exercise.notes);
  const [notes, setNotes] = useState(exercise.notes ?? '');

  const prevSets = previous?.sets.filter((s) => s.setType !== 'warmup');
  const done = exercise.sets.filter((s) => s.isCompleted).length;
  const hasTargets = exercise.repMin !== null && exercise.repMax !== null;
  const pending = exercise.sets.filter((s) => !s.isCompleted && s.setType !== 'warmup');
  const appliedWeight =
    pending.length > 0 && pending.every((s) => s.weightKg === pending[0]?.weightKg)
      ? (pending[0]?.weightKg ?? null)
      : null;

  // Working-set numbering skips warm-ups (shown as "C").
  let workingNumber = 0;
  const labels = exercise.sets.map((s) => (s.setType === 'warmup' ? 'C' : String(++workingNumber)));

  return (
    <Card style={[styles.card, exercise.supersetGroup ? styles.superset : null]}>
      <View style={styles.header}>
        {exercise.supersetGroup ? (
          <View style={styles.tag}>
            <AppText variant="caption" style={{ color: colors.onAccent }}>
              {exercise.supersetGroup}
            </AppText>
          </View>
        ) : null}
        <View style={styles.titleText}>
          <AppText variant="heading" numberOfLines={2}>
            {exercise.exerciseName}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {hasTargets
              ? `Objetivo ${formatTargets({
                  targetSets: exercise.sets.length,
                  repMin: exercise.repMin as number,
                  repMax: exercise.repMax as number,
                  targetRir: exercise.targetRir,
                })} · `
              : ''}
            {done}/{exercise.sets.length} series
          </AppText>
        </View>
        <IconButton
          icon={MoreVertical}
          label={`Opciones de ${exercise.exerciseName}`}
          variant="plain"
          onPress={() => onOpenMenu(exercise)}
        />
      </View>

      <View style={styles.last}>
        <AppText variant="caption" color={previous ? 'text' : 'textFaint'}>
          {previous && prevSets && prevSets.length > 0
            ? `Última sesión (${SHORT_DATE.format(fromLocalDateKey(previous.localDate))}): ${prevSets
                .map((s) => formatPreviousSet(s, unit))
                .join(', ')}`
            : 'Sin registros anteriores de este ejercicio'}
        </AppText>
      </View>

      {recommendation ? (
        <RecommendationBanner
          recommendation={recommendation}
          unit={unit}
          appliedWeightKg={appliedWeight}
          onApply={pending.length > 0 ? (kg) => onApplyWeight(exercise, kg) : undefined}
        />
      ) : null}

      <View style={styles.columns} importantForAccessibility="no-hide-descendants">
        <AppText variant="caption" color="textFaint" style={styles.colNum}>
          Serie
        </AppText>
        <AppText variant="caption" color="textFaint" style={styles.colPrev}>
          Anterior
        </AppText>
        <AppText variant="caption" color="textFaint" style={styles.colWeight}>
          {unit}
        </AppText>
        <AppText variant="caption" color="textFaint" style={styles.colReps}>
          Reps
        </AppText>
        <AppText variant="caption" color="textFaint" style={styles.colRir}>
          RIR
        </AppText>
        <View style={styles.colCheck} />
      </View>

      {exercise.sets.map((set, i) => {
        const prevSet = prevSets?.[i];
        return (
          <SetRow
            key={set.id}
            set={set}
            label={labels[i] ?? String(i + 1)}
            previousLabel={prevSet ? formatPreviousSet(prevSet, unit) : null}
            suggestion={suggestionFor(i, exercise.sets, prevSets)}
            unit={unit}
            onComplete={(s, v) => onComplete(exercise, s, v)}
            onUncomplete={onUncomplete}
            onSaveDraft={onSaveDraft}
            onOpenMenu={onOpenSetMenu}
          />
        );
      })}

      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          onPress={() => onAddSet(exercise)}
          style={styles.footerButton}
          hitSlop={4}
        >
          <Plus size={18} color={colors.accent} />
          <AppText variant="label" color="accent">
            Añadir serie
          </AppText>
        </Pressable>
        {!notesOpen ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setNotesOpen(true)}
            style={styles.footerButton}
            hitSlop={4}
          >
            <StickyNote size={16} color={colors.textMuted} />
            <AppText variant="label" color="textMuted">
              Nota
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {notesOpen ? (
        <TextField
          placeholder="Notas de este ejercicio (agarre, sensaciones…)"
          value={notes}
          onChangeText={setNotes}
          onEndEditing={() => onSaveNotes(exercise, notes.trim() || null)}
          multiline
          maxLength={300}
        />
      ) : null}
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { gap: spacing.sm, paddingHorizontal: spacing.sm },
  superset: { borderLeftWidth: 3, borderLeftColor: colors.accent },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingLeft: spacing.sm,
  },
  tag: {
    marginTop: 2,
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: { flex: 1, gap: spacing.xxs },
  last: { paddingHorizontal: spacing.sm },
  columns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  colNum: { width: 32, textAlign: 'center' },
  colPrev: { flex: 1, textAlign: 'center' },
  colWeight: { width: 68, textAlign: 'center' },
  colReps: { width: 52, textAlign: 'center' },
  colRir: { width: 44, textAlign: 'center' },
  colCheck: { width: 44 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.sm },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.xs,
  },
});
