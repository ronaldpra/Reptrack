import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  ChevronDown,
  CircleAlert,
  Flag,
  Link2,
  Link2Off,
  Pause,
  Play,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ActionSheet,
  AppText,
  Button,
  EmptyState,
  IconButton,
  type ActionSheetOption,
} from '@/components/ui';
import { isLinkedWithNext, toggleSupersetWithNext } from '@/features/routines/supersets';
import { ElapsedTime } from '@/features/workout/components/ElapsedTime';
import { ExerciseCard } from '@/features/workout/components/ExerciseCard';
import { RestTimerBar } from '@/features/workout/components/RestTimerBar';
import { restAfterSet } from '@/features/workout/setInput';
import {
  addSet,
  completeSet,
  discardWorkout,
  EmptyWorkoutError,
  finishWorkout,
  getInProgressWorkoutId,
  pauseWorkout,
  removeSet,
  removeWorkoutExercise,
  resumeWorkout,
  saveSetValues,
  saveWorkoutLayout,
  setSetType,
  setWorkoutExerciseNotes,
  uncompleteSet,
  type SessionExercise,
} from '@/repositories/workouts';
import { syncGamification } from '@/repositories/gamification';
import { haptics } from '@/services/haptics';
import { useActiveWorkout } from '@/stores/activeWorkout';
import { usePreferences } from '@/stores/preferences';
import { useRestTimer } from '@/stores/restTimer';
import { colors, radius, spacing } from '@/theme';
import type { SetType, WorkoutSet } from '@/types/models';

const KEEP_AWAKE_TAG = 'active-workout';

const SET_TYPE_OPTIONS: { type: SetType; label: string }[] = [
  { type: 'working', label: 'Serie normal' },
  { type: 'warmup', label: 'Calentamiento (no cuenta)' },
  { type: 'dropset', label: 'Drop set' },
  { type: 'failure', label: 'Al fallo' },
];

type Sheet = { title: string; options: ActionSheetOption[] } | null;

export default function ActiveWorkoutScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { session, previous, recommendations, error, load, refresh, clear } = useActiveWorkout();
  const unit = usePreferences((s) => s.weightUnit);
  const keepAwake = usePreferences((s) => s.keepScreenAwake);
  const defaultRest = usePreferences((s) => s.defaultRestSeconds);
  const restEndsAt = useRestTimer((s) => s.endsAt);
  const startRest = useRestTimer((s) => s.start);
  const skipRest = useRestTimer((s) => s.skip);
  const [missing, setMissing] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [finishing, setFinishing] = useState(false);

  // Load (or reload after picker screens) whenever the screen is focused.
  useFocusEffect(
    useCallback(() => {
      getInProgressWorkoutId(db).then((id) => {
        if (id) load(db, id);
        else setMissing(true);
      });
    }, [db, load]),
  );

  useEffect(() => {
    if (!keepAwake) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [keepAwake]);

  const run = (promise: Promise<unknown>, failure = 'No se pudo guardar') =>
    promise
      .then(() => refresh(db))
      .catch((e: unknown) => Alert.alert(failure, e instanceof Error ? e.message : String(e)));

  if (missing && !session) {
    return (
      <View style={[styles.root, styles.center, { paddingTop: insets.top }]}>
        <EmptyState
          icon={CircleAlert}
          title="No hay entrenamiento en curso"
          message="Empieza uno desde la pestaña Entrenar."
          actionLabel="Volver"
          onAction={() => router.back()}
        />
      </View>
    );
  }
  if (!session) {
    return (
      <View style={[styles.root, styles.center]}>
        {error ? (
          <AppText color="danger">{error}</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </View>
    );
  }

  const paused = session.pausedAt !== null;
  const completedSets = session.exercises.reduce(
    (n, e) => n + e.sets.filter((s) => s.isCompleted).length,
    0,
  );
  const totalSets = session.exercises.reduce((n, e) => n + e.sets.length, 0);

  // ───── Set actions ─────
  const onComplete = (
    exercise: SessionExercise,
    set: WorkoutSet,
    values: { weightKg: number; reps: number; rir: number | null },
  ) => {
    run(completeSet(db, set.id, values));
    const rest = restAfterSet(session.exercises, exercise.id, defaultRest);
    if (rest > 0) startRest(rest);
  };

  const onUncomplete = (set: WorkoutSet) => run(uncompleteSet(db, set.id));

  /** User-confirmed: pre-fill the load of the pending working sets (reps stay as typed). */
  const applyWeight = (exercise: SessionExercise, weightKg: number) => {
    haptics.success();
    run(
      Promise.all(
        exercise.sets
          .filter((s) => !s.isCompleted && s.setType !== 'warmup')
          .map((s) => saveSetValues(db, s.id, { weightKg, reps: s.reps, rir: s.rir })),
      ),
    );
  };

  const onSaveDraft = (
    set: WorkoutSet,
    v: { weightKg: number | null; reps: number | null; rir: number | null },
  ) => {
    if (v.weightKg === set.weightKg && v.reps === set.reps && v.rir === set.rir) return;
    saveSetValues(db, set.id, v).catch(() => {});
  };

  const openSetMenu = (set: WorkoutSet) =>
    setSheet({
      title: 'Serie',
      options: [
        ...SET_TYPE_OPTIONS.map((o) => ({
          label: o.label,
          selected: set.setType === o.type,
          onPress: () => run(setSetType(db, set.id, o.type)),
        })),
        {
          label: 'Eliminar serie',
          icon: Trash2,
          destructive: true,
          onPress: () => run(removeSet(db, set.id)),
        },
      ],
    });

  // ───── Exercise actions ─────
  const openExerciseMenu = (exercise: SessionExercise) => {
    const index = session.exercises.findIndex((e) => e.id === exercise.id);
    const canLink = index < session.exercises.length - 1;
    const linked = isLinkedWithNext(session.exercises, index);
    const options: ActionSheetOption[] = [
      {
        label: 'Sustituir ejercicio',
        icon: Repeat,
        onPress: () =>
          router.push({
            pathname: '/exercises',
            params: { pickFor: 'workoutReplace', targetId: exercise.id },
          }),
      },
    ];
    if (canLink) {
      options.push({
        label: linked ? 'Separar del siguiente' : 'Superserie con el siguiente',
        icon: linked ? Link2Off : Link2,
        onPress: () =>
          run(
            saveWorkoutLayout(
              db,
              session.id,
              toggleSupersetWithNext(session.exercises, index).map((e) => ({
                id: e.id,
                supersetGroup: e.supersetGroup,
              })),
            ),
          ),
      });
    }
    options.push({
      label: 'Quitar ejercicio',
      icon: Trash2,
      destructive: true,
      onPress: () => {
        const logged = exercise.sets.some((s) => s.isCompleted);
        if (!logged) {
          run(removeWorkoutExercise(db, exercise.id));
          return;
        }
        Alert.alert('Quitar ejercicio', 'Se eliminarán también las series ya registradas.', [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Quitar',
            style: 'destructive',
            onPress: () => run(removeWorkoutExercise(db, exercise.id)),
          },
        ]);
      },
    });
    setSheet({ title: exercise.exerciseName, options });
  };

  // ───── Session actions ─────
  const togglePause = () => {
    haptics.tap();
    run(paused ? resumeWorkout(db, session.id) : pauseWorkout(db, session.id));
  };

  const discard = () =>
    Alert.alert('Descartar entrenamiento', 'Se borrará esta sesión y todas sus series.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Descartar',
        style: 'destructive',
        onPress: async () => {
          await discardWorkout(db, session.id);
          skipRest();
          clear();
          router.back();
        },
      },
    ]);

  const finish = async () => {
    setFinishing(true);
    try {
      await finishWorkout(db, session.id);
      // Ranks and achievements are derived; a failure here must not lose the workout.
      await syncGamification(db).catch((e: unknown) =>
        console.warn('[RepTrack] Gamification sync failed', e),
      );
      skipRest();
      clear();
      haptics.success();
      router.replace(`/workout/summary/${session.id}`);
    } catch (e) {
      setFinishing(false);
      if (e instanceof EmptyWorkoutError) {
        Alert.alert('Nada que guardar', e.message, [
          { text: 'Seguir entrenando', style: 'cancel' },
          { text: 'Descartar', style: 'destructive', onPress: discard },
        ]);
      } else {
        Alert.alert('No se pudo terminar', e instanceof Error ? e.message : String(e));
      }
    }
  };

  const confirmFinish = () => {
    const pending = totalSets - completedSets;
    Alert.alert(
      'Terminar entrenamiento',
      pending > 0
        ? `Hay ${pending} ${pending === 1 ? 'serie sin completar' : 'series sin completar'}. Se descartarán y se guardará el resto.`
        : '¿Guardar el entrenamiento?',
      [
        { text: 'Seguir', style: 'cancel' },
        { text: 'Terminar', onPress: finish },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <IconButton
          icon={ChevronDown}
          label="Minimizar entrenamiento"
          variant="plain"
          onPress={() => router.back()}
        />
        <View style={styles.headerText}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {session.name}
          </AppText>
          <View style={styles.headerMeta}>
            <ElapsedTime
              variant="label"
              color={paused ? 'warning' : 'accent'}
              startedAt={session.startedAt}
              pausedAt={session.pausedAt}
              pausedSeconds={session.pausedSeconds}
            />
            <AppText variant="label" color="textMuted">
              · {completedSets}/{totalSets} series
            </AppText>
          </View>
        </View>
        <IconButton
          icon={paused ? Play : Pause}
          label={paused ? 'Reanudar entrenamiento' : 'Pausar entrenamiento'}
          onPress={togglePause}
        />
        <IconButton
          icon={Flag}
          label="Terminar entrenamiento"
          variant="accent"
          onPress={confirmFinish}
        />
      </View>

      {paused ? (
        <View style={styles.pausedBanner}>
          <AppText variant="label" color="warning">
            En pausa · el tiempo no cuenta
          </AppText>
          <Button label="Reanudar" variant="secondary" icon={Play} onPress={togglePause} />
        </View>
      ) : null}

      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + (restEndsAt ? 140 : spacing.xxl) },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {session.exercises.length === 0 ? (
            <EmptyState
              icon={Plus}
              title="Entrenamiento vacío"
              message="Añade ejercicios para empezar a registrar series."
            />
          ) : (
            session.exercises.map((ex) => (
              <ExerciseCard
                key={ex.id}
                exercise={ex}
                previous={previous.get(ex.exerciseId)}
                recommendation={recommendations.get(ex.id)}
                unit={unit}
                onComplete={onComplete}
                onUncomplete={onUncomplete}
                onSaveDraft={onSaveDraft}
                onOpenSetMenu={openSetMenu}
                onOpenMenu={openExerciseMenu}
                onAddSet={(e) => run(addSet(db, e.id))}
                onSaveNotes={(e, notes) => run(setWorkoutExerciseNotes(db, e.id, notes))}
                onApplyWeight={applyWeight}
              />
            ))
          )}

          <Button
            label="Añadir ejercicio"
            icon={Plus}
            variant="secondary"
            onPress={() =>
              router.push({
                pathname: '/exercises',
                params: { pickFor: 'workout', targetId: session.id },
              })
            }
          />
          <Button
            label="Terminar entrenamiento"
            icon={Flag}
            size="lg"
            loading={finishing}
            onPress={confirmFinish}
          />
          <Button label="Descartar entrenamiento" variant="ghost" onPress={discard} />
        </ScrollView>
      </KeyboardAvoidingView>

      <RestTimerBar bottomInset={insets.bottom} />

      <ActionSheet
        visible={sheet !== null}
        title={sheet?.title}
        options={sheet?.options ?? []}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.bg,
  },
  headerText: { flex: 1 },
  headerMeta: { flexDirection: 'row', gap: spacing.xs },
  pausedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    margin: spacing.md,
    marginBottom: 0,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.warningSoft,
  },
  content: { padding: spacing.md, gap: spacing.md },
});
