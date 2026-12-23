import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { CircleAlert, Pencil, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Chip, EmptyState, Screen, SectionHeader } from '@/components/ui';
import { EQUIPMENT_LABELS, EXERCISE_TYPE_LABELS, MUSCLE_LABELS } from '@/constants/labels';
import { ExerciseRankSection } from '@/features/gamification/components/ExerciseRankSection';
import { ExerciseProgressSection } from '@/features/progression/components/ExerciseProgressSection';
import { ExerciseStatsSection } from '@/features/stats/components/ExerciseStatsSection';
import { deleteCustomExercise, getExercise } from '@/repositories/exercises';
import { deleteAppImage, resolveAppImage } from '@/services/images';
import { useExerciseLibrary } from '@/stores/exercises';
import { colors, radius, spacing } from '@/theme';
import type { Exercise } from '@/types/models';

export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const reloadLibrary = useExerciseLibrary((s) => s.load);
  // Re-read when the library changes (e.g. after editing this exercise).
  const libraryVersion = useExerciseLibrary((s) => s.exercises);
  const [exercise, setExercise] = useState<Exercise | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    getExercise(db, id)
      .then((ex) => alive && setExercise(ex))
      .catch(() => alive && setExercise(null));
    return () => {
      alive = false;
    };
  }, [db, id, libraryVersion]);

  if (exercise === undefined) {
    return (
      <Screen title="Ejercicio" onBack={() => router.back()}>
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  if (exercise === null) {
    return (
      <Screen title="Ejercicio" onBack={() => router.back()}>
        <EmptyState
          icon={CircleAlert}
          title="Ejercicio no encontrado"
          message="Puede que se haya eliminado."
        />
      </Screen>
    );
  }

  const confirmDelete = () => {
    Alert.alert(
      'Eliminar ejercicio',
      `¿Eliminar «${exercise.name}»? Si ya lo has usado en entrenamientos, el historial se conservará.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const imagePath = await deleteCustomExercise(db, exercise.id);
              if (imagePath) deleteAppImage(imagePath);
              await reloadLibrary(db, true);
              router.back();
            } catch (e) {
              Alert.alert('No se pudo eliminar', e instanceof Error ? e.message : String(e));
            }
          },
        },
      ],
    );
  };

  const steps = exercise.instructions?.split('\n') ?? [];
  const tips = exercise.tips?.split('\n') ?? [];
  const mistakes = exercise.commonMistakes?.split('\n') ?? [];

  return (
    <Screen
      title={exercise.name}
      subtitle={exercise.altName ?? (exercise.isCustom ? 'Ejercicio propio' : undefined)}
      onBack={() => router.back()}
    >
      {exercise.imageUri ? (
        <Image
          source={{ uri: resolveAppImage(exercise.imageUri) }}
          style={styles.image}
          contentFit="cover"
          accessibilityLabel={`Imagen de ${exercise.name}`}
        />
      ) : null}

      <Card style={styles.meta}>
        <MetaRow label="Músculo principal">
          <Chip label={MUSCLE_LABELS[exercise.primaryMuscle]} selected />
        </MetaRow>
        {exercise.secondaryMuscles.length > 0 ? (
          <MetaRow label="Secundarios">
            {exercise.secondaryMuscles.map((m) => (
              <Chip key={m} label={MUSCLE_LABELS[m]} />
            ))}
          </MetaRow>
        ) : null}
        <View style={styles.inline}>
          <MetaValue label="Equipamiento" value={EQUIPMENT_LABELS[exercise.equipment]} />
          <MetaValue label="Tipo" value={EXERCISE_TYPE_LABELS[exercise.exerciseType]} />
        </View>
      </Card>

      {exercise.description ? (
        <AppText variant="body" color="textMuted">
          {exercise.description}
        </AppText>
      ) : null}

      {steps.length > 0 ? (
        <View>
          <SectionHeader title="Ejecución" />
          <Card style={styles.list}>
            {steps.map((step, i) => (
              <View key={i} style={styles.step}>
                <View style={styles.stepNum}>
                  <AppText variant="label" style={{ color: colors.onAccent }}>
                    {i + 1}
                  </AppText>
                </View>
                <AppText variant="body" style={styles.flex}>
                  {step}
                </AppText>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <BulletSection title="Consejos técnicos" items={tips} color={colors.accent} />
      <BulletSection title="Errores frecuentes" items={mistakes} color={colors.danger} />

      <ExerciseProgressSection exercise={exercise} />
      <ExerciseRankSection exerciseId={exercise.id} />
      <ExerciseStatsSection exerciseId={exercise.id} />

      {exercise.isCustom ? (
        <View style={styles.actions}>
          <Button
            label="Editar"
            icon={Pencil}
            variant="secondary"
            style={styles.flex}
            onPress={() =>
              router.push({ pathname: '/exercises/edit', params: { id: exercise.id } })
            }
          />
          <Button
            label="Eliminar"
            icon={Trash2}
            variant="danger"
            style={styles.flex}
            onPress={confirmDelete}
          />
        </View>
      ) : null}
    </Screen>
  );
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.metaRow}>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

function MetaValue({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.flex}>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );
}

function BulletSection({ title, items, color }: { title: string; items: string[]; color: string }) {
  if (items.length === 0) return null;
  return (
    <View>
      <SectionHeader title={title} />
      <Card style={styles.list}>
        {items.map((item, i) => (
          <View key={i} style={styles.bullet}>
            <View style={[styles.dot, { backgroundColor: color }]} />
            <AppText variant="body" style={styles.flex}>
              {item}
            </AppText>
          </View>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg },
  meta: { gap: spacing.lg },
  metaRow: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  inline: { flexDirection: 'row', gap: spacing.lg },
  list: { gap: spacing.md },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bullet: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', gap: spacing.md },
});
