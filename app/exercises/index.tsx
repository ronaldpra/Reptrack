import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Plus, SearchX } from 'lucide-react-native';
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, EmptyState, IconButton, Screen } from '@/components/ui';
import { ExerciseFilterBar } from '@/features/exercises/components/ExerciseFilterBar';
import { ExerciseRow } from '@/features/exercises/components/ExerciseRow';
import { filterExercises, type ExerciseFilters } from '@/features/exercises/filter';
import { defaultTargets } from '@/features/routines/targets';
import { addExercisesToDay } from '@/repositories/routines';
import { addExercisesToWorkout, replaceWorkoutExercise } from '@/repositories/workouts';
import { haptics } from '@/services/haptics';
import { useExerciseLibrary } from '@/stores/exercises';
import { useProfileStore } from '@/stores/profile';
import { colors, spacing } from '@/theme';
import type { Exercise } from '@/types/models';

const INITIAL: ExerciseFilters = { query: '', muscle: null, equipment: null };

/**
 * `pickFor` turns the library into a picker:
 * - routineDay / workout: multi-select, added in tap order,
 * - workoutReplace: single tap swaps the exercise of a session slot.
 */
type PickTarget = 'routineDay' | 'workout' | 'workoutReplace';

export default function ExerciseLibraryScreen() {
  const params = useLocalSearchParams<{ pickFor?: PickTarget; targetId?: string }>();
  const pickFor = params.targetId ? params.pickFor : undefined;
  const picking = pickFor === 'routineDay' || pickFor === 'workout';
  const replacing = pickFor === 'workoutReplace';

  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { exercises, status, error, load } = useExerciseLibrary();
  const [filters, setFilters] = useState<ExerciseFilters>(INITIAL);
  // Typing stays responsive; filtering runs on the deferred value.
  const deferred = useDeferredValue(filters);
  // Selection keeps tap order: exercises are added to the day in that order.
  const [selected, setSelected] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    load(db);
  }, [db, load]);

  const results = useMemo(() => filterExercises(exercises, deferred), [exercises, deferred]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const onRowPress = useCallback(
    (ex: Exercise) => {
      if (replacing && params.targetId) {
        replaceWorkoutExercise(db, params.targetId, ex.id)
          .then(() => {
            haptics.success();
            router.back();
          })
          .catch((e: unknown) =>
            Alert.alert('No se pudo sustituir', e instanceof Error ? e.message : String(e)),
          );
        return;
      }
      if (!picking) {
        router.push(`/exercises/${ex.id}`);
        return;
      }
      haptics.tap();
      setSelected((s) => (s.includes(ex.id) ? s.filter((id) => id !== ex.id) : [...s, ex.id]));
    },
    [picking, replacing, params.targetId, db],
  );

  const createExercise = () =>
    router.push({
      pathname: '/exercises/edit',
      params: { name: filters.query.trim(), fromPicker: picking ? '1' : '' },
    });

  const confirmPick = async () => {
    if (!params.targetId) return;
    setAdding(true);
    try {
      if (pickFor === 'workout') {
        await addExercisesToWorkout(db, params.targetId, selected);
        haptics.success();
        router.back();
        return;
      }
      const profile = useProfileStore.getState().profile;
      const byId = new Map(exercises.map((e) => [e.id, e]));
      await addExercisesToDay(
        db,
        params.targetId,
        selected.flatMap((id) => {
          const ex = byId.get(id);
          return ex
            ? [
                {
                  exerciseId: id,
                  targets: defaultTargets(
                    ex.exerciseType,
                    profile?.goal ?? null,
                    profile?.experience ?? null,
                  ),
                },
              ]
            : [];
        }),
      );
      haptics.success();
      router.back();
    } catch (e) {
      setAdding(false);
      Alert.alert('No se pudieron añadir', e instanceof Error ? e.message : String(e));
    }
  };

  const hasFilters = filters.query !== '' || filters.muscle !== null || filters.equipment !== null;

  return (
    <Screen
      title={replacing ? 'Sustituir por…' : picking ? 'Añadir ejercicios' : 'Ejercicios'}
      subtitle={status === 'ready' ? `${results.length} de ${exercises.length}` : 'Biblioteca'}
      onBack={() => router.back()}
      headerRight={
        <IconButton icon={Plus} label="Crear ejercicio" variant="accent" onPress={createExercise} />
      }
      scroll={false}
    >
      <View style={styles.filters}>
        <ExerciseFilterBar
          filters={filters}
          onChange={(patch) => setFilters((f) => ({ ...f, ...patch }))}
        />
      </View>

      {status === 'error' ? (
        <EmptyState
          icon={SearchX}
          title="No se pudo cargar la biblioteca"
          message={error ?? ''}
          actionLabel="Reintentar"
          onAction={() => load(db, true)}
        />
      ) : status !== 'ready' ? (
        <ActivityIndicator color={colors.accent} style={styles.loader} />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(e) => e.id}
          extraData={selectedSet}
          renderItem={({ item }) => (
            <ExerciseRow
              exercise={item}
              onPress={onRowPress}
              selected={picking ? selectedSet.has(item.id) : undefined}
            />
          )}
          ItemSeparatorComponent={Separator}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={14}
          contentContainerStyle={{
            paddingBottom: (picking ? 96 : 0) + insets.bottom + spacing.xl,
          }}
          ListEmptyComponent={
            <EmptyState
              icon={SearchX}
              title="Sin resultados"
              message={
                filters.query
                  ? `No hay ejercicios que coincidan con «${filters.query}».`
                  : 'Ningún ejercicio cumple estos filtros.'
              }
              actionLabel={filters.query ? 'Crear este ejercicio' : undefined}
              onAction={filters.query ? createExercise : undefined}
            />
          }
          ListFooterComponent={
            results.length > 0 && hasFilters ? (
              <View style={styles.footer}>
                <AppText variant="caption" color="textMuted" align="center">
                  ¿No encuentras lo que buscas?
                </AppText>
                <Button label="Crear ejercicio propio" variant="ghost" onPress={createExercise} />
              </View>
            ) : undefined
          }
        />
      )}

      {picking ? (
        <View style={[styles.pickBar, { paddingBottom: insets.bottom + spacing.lg }]}>
          <Button
            label={
              selected.length === 0
                ? 'Selecciona ejercicios'
                : `Añadir ${selected.length} ${selected.length === 1 ? 'ejercicio' : 'ejercicios'}`
            }
            size="lg"
            fullWidth
            disabled={selected.length === 0}
            loading={adding}
            onPress={confirmPick}
          />
        </View>
      ) : null}
    </Screen>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  filters: { marginTop: spacing.lg, marginHorizontal: -spacing.lg },
  loader: { marginTop: spacing.xxxl },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 76 },
  footer: { paddingTop: spacing.xl, alignItems: 'center' },
  pickBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
