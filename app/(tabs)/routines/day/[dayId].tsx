import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { CircleAlert, Dumbbell, Link2, Link2Off, Plus, Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Chip,
  EmptyState,
  Screen,
  SectionHeader,
  SortableList,
  TextField,
} from '@/components/ui';
import { EQUIPMENT_LABELS, WEEKDAY_SHORT_LABELS } from '@/constants/labels';
import {
  applyOrder,
  isLinkedWithNext,
  normalizeSupersets,
  toggleSupersetWithNext,
} from '@/features/routines/supersets';
import { formatRest, formatTargets } from '@/features/routines/targets';
import { useFocusData } from '@/hooks/useFocusData';
import {
  deleteRoutineDay,
  getRoutineDay,
  saveDayLayout,
  updateRoutineDay,
  type RoutineDayDetail,
  type RoutineExerciseDetail,
} from '@/repositories/routines';
import { haptics } from '@/services/haptics';
import { colors, radius, spacing } from '@/theme';
import type { Weekday } from '@/types/domain';

const ROW_HEIGHT = 84;

export default function RoutineDayScreen() {
  const { dayId } = useLocalSearchParams<{ dayId: string }>();
  const db = useSQLiteContext();
  const {
    data: day,
    error,
    reload,
  } = useFocusData(useCallback(() => getRoutineDay(db, dayId), [db, dayId]));

  if (error || day === null) {
    return (
      <Screen title="Día" onBack={() => router.back()}>
        <EmptyState icon={CircleAlert} title="Día no encontrado" message={error ?? ''} />
      </Screen>
    );
  }
  if (!day) {
    return (
      <Screen title="Día" onBack={() => router.back()}>
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  // Keyed by day id: local text state initialises once and survives reloads.
  return <DayEditor key={day.id} day={day} reload={reload} />;
}

function DayEditor({ day, reload }: { day: RoutineDayDetail; reload: () => Promise<void> }) {
  const db = useSQLiteContext();
  // Local editable copies of day fields, committed on blur / selection.
  const [name, setName] = useState(day.name);
  const [notes, setNotes] = useState(day.notes ?? '');

  const fail = (title: string) => (e: unknown) =>
    Alert.alert(title, e instanceof Error ? e.message : String(e));

  const saveDay = (
    patch: Partial<{ name: string; weekday: Weekday | null; notes: string | null }>,
  ) => {
    const next = {
      name: (patch.name ?? name).trim() || day.name,
      weekday: patch.weekday === undefined ? day.weekday : patch.weekday,
      notes: patch.notes === undefined ? notes.trim() || null : patch.notes,
    };
    updateRoutineDay(db, day.id, next).then(reload).catch(fail('No se pudo guardar el día'));
  };

  const saveLayout = (items: RoutineExerciseDetail[]) => {
    const normalized = normalizeSupersets(items);
    saveDayLayout(
      db,
      day.id,
      normalized.map((e) => ({ id: e.id, supersetGroup: e.supersetGroup })),
    )
      .then(reload)
      .catch(fail('No se pudo guardar el orden'));
  };

  const toggleLink = (index: number) => {
    haptics.tap();
    saveLayout(toggleSupersetWithNext(day.exercises, index));
  };

  const removeDay = () =>
    Alert.alert('Eliminar día', `¿Eliminar «${day.name}» y sus ejercicios?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () =>
          deleteRoutineDay(db, day.id)
            .then(() => router.back())
            .catch(fail('No se pudo eliminar')),
      },
    ]);

  const addExercises = () =>
    router.push({ pathname: '/exercises', params: { pickFor: 'routineDay', targetId: day.id } });

  return (
    <Screen title={day.name} subtitle="Día de entrenamiento" onBack={() => router.back()}>
      <TextField
        label="Nombre del día"
        value={name}
        onChangeText={setName}
        onEndEditing={() => name.trim() !== day.name && saveDay({ name })}
        maxLength={40}
      />

      <View style={styles.group}>
        <AppText variant="label" color="textMuted">
          Día de la semana (opcional)
        </AppText>
        <View style={styles.weekdays}>
          {WEEKDAY_SHORT_LABELS.map((label, i) => {
            const wd = i as Weekday;
            return (
              <Chip
                key={label + i}
                label={label}
                selected={day.weekday === wd}
                onPress={() => saveDay({ weekday: day.weekday === wd ? null : wd })}
              />
            );
          })}
        </View>
        <AppText variant="caption" color="textFaint">
          Si otro día de esta rutina tenía este día de la semana, se le quitará.
        </AppText>
      </View>

      <View>
        <SectionHeader title={`Ejercicios (${day.exercises.length})`} />
        {day.exercises.length === 0 ? (
          <Card>
            <EmptyState
              compact
              icon={Dumbbell}
              title="Día vacío"
              message="Añade ejercicios desde la biblioteca."
            />
          </Card>
        ) : (
          <SortableList
            data={day.exercises}
            itemHeight={ROW_HEIGHT}
            itemLabel={(e) => e.exerciseName}
            onReorder={(ids) => saveLayout(applyOrder(day.exercises, ids))}
            renderItem={(ex, index) => (
              <ExerciseRow
                exercise={ex}
                linked={isLinkedWithNext(day.exercises, index)}
                canLink={index < day.exercises.length - 1}
                onToggleLink={() => toggleLink(index)}
              />
            )}
          />
        )}
        <Button
          label="Añadir ejercicios"
          icon={Plus}
          variant="secondary"
          onPress={addExercises}
          style={styles.add}
        />
      </View>

      <TextField
        label="Notas del día (opcional)"
        value={notes}
        onChangeText={setNotes}
        onEndEditing={() => notes.trim() !== (day.notes ?? '') && saveDay({})}
        multiline
        maxLength={500}
      />

      <Button label="Eliminar día" icon={Trash2} variant="danger" onPress={removeDay} />
    </Screen>
  );
}

function ExerciseRow({
  exercise,
  linked,
  canLink,
  onToggleLink,
}: {
  exercise: RoutineExerciseDetail;
  linked: boolean;
  canLink: boolean;
  onToggleLink: () => void;
}) {
  const inSuperset = exercise.supersetGroup !== null;
  return (
    <View style={styles.rowWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${exercise.exerciseName}, ${formatTargets(exercise)}`}
        onPress={() => router.push(`/routines/exercise/${exercise.id}`)}
        android_ripple={{ color: colors.surface3 }}
        style={[styles.row, inSuperset && styles.rowSuperset]}
      >
        {inSuperset ? (
          <View style={styles.supersetTag}>
            <AppText variant="caption" style={{ color: colors.onAccent }}>
              {exercise.supersetGroup}
            </AppText>
          </View>
        ) : null}
        <View style={styles.flex}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {exercise.exerciseName}
          </AppText>
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {formatTargets(exercise)} · {formatRest(exercise.restSeconds)} ·{' '}
            {EQUIPMENT_LABELS[exercise.equipment]}
          </AppText>
        </View>
        {canLink ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              linked ? 'Separar de la superserie' : 'Hacer superserie con el siguiente'
            }
            hitSlop={8}
            onPress={onToggleLink}
            style={[styles.link, linked && styles.linkOn]}
          >
            {linked ? (
              <Link2 size={18} color={colors.onAccent} />
            ) : (
              <Link2Off size={18} color={colors.textFaint} />
            )}
          </Pressable>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  weekdays: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  add: { marginTop: spacing.md },
  flex: { flex: 1, gap: spacing.xxs },
  rowWrap: { flex: 1, paddingVertical: spacing.xs },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  rowSuperset: { borderLeftWidth: 3, borderLeftColor: colors.accent },
  supersetTag: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkOn: { backgroundColor: colors.accent },
});
