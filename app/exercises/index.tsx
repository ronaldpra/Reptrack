import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Plus, SearchX } from 'lucide-react-native';
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, EmptyState, IconButton, Screen } from '@/components/ui';
import { ExerciseFilterBar } from '@/features/exercises/components/ExerciseFilterBar';
import { ExerciseRow } from '@/features/exercises/components/ExerciseRow';
import { filterExercises, type ExerciseFilters } from '@/features/exercises/filter';
import { useExerciseLibrary } from '@/stores/exercises';
import { colors, spacing } from '@/theme';
import type { Exercise } from '@/types/models';

const INITIAL: ExerciseFilters = { query: '', muscle: null, equipment: null };

export default function ExerciseLibraryScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { exercises, status, error, load } = useExerciseLibrary();
  const [filters, setFilters] = useState<ExerciseFilters>(INITIAL);
  // Typing stays responsive; filtering runs on the deferred value.
  const deferred = useDeferredValue(filters);

  useEffect(() => {
    load(db);
  }, [db, load]);

  const results = useMemo(() => filterExercises(exercises, deferred), [exercises, deferred]);

  const openExercise = useCallback((ex: Exercise) => router.push(`/exercises/${ex.id}`), []);
  const createExercise = () =>
    router.push({ pathname: '/exercises/edit', params: { name: filters.query.trim() } });

  const hasFilters = filters.query !== '' || filters.muscle !== null || filters.equipment !== null;

  return (
    <Screen
      title="Ejercicios"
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
          renderItem={({ item }) => <ExerciseRow exercise={item} onPress={openExercise} />}
          ItemSeparatorComponent={Separator}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={14}
          contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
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
});
