import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { BookOpen, ChevronRight, ClipboardList, Plus } from 'lucide-react-native';
import { useCallback } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  EmptyState,
  IconButton,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { SPLIT_LABELS } from '@/constants/labels';
import { useFocusData } from '@/hooks/useFocusData';
import { listRoutines, type RoutineSummary } from '@/repositories/routines';
import { colors, radius, spacing } from '@/theme';

export default function RoutinesScreen() {
  const db = useSQLiteContext();
  const { data: routines, error, reload } = useFocusData(useCallback(() => listRoutines(db), [db]));

  const createRoutine = () => router.push('/routines/new');

  return (
    <Screen
      title="Rutinas"
      subtitle="Planifica tus días de entrenamiento"
      headerRight={
        <IconButton icon={Plus} label="Nueva rutina" variant="accent" onPress={createRoutine} />
      }
    >
      <Card
        onPress={() => router.push('/exercises')}
        accessibilityLabel="Abrir biblioteca de ejercicios"
        style={styles.row}
      >
        <View style={styles.icon}>
          <BookOpen size={20} color={colors.accent} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong">Biblioteca de ejercicios</AppText>
          <AppText variant="caption" color="textMuted">
            Busca, filtra y crea tus propios ejercicios
          </AppText>
        </View>
        <ChevronRight size={20} color={colors.textFaint} />
      </Card>

      {error ? (
        <EmptyState
          icon={ClipboardList}
          title="No se pudieron cargar las rutinas"
          message={error}
          actionLabel="Reintentar"
          onAction={reload}
        />
      ) : !routines ? (
        <ActivityIndicator color={colors.accent} />
      ) : routines.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="Aún no tienes rutinas"
            message="Empieza con una plantilla (Push Pull Legs, Torso/Pierna, Full Body, Arnold) o crea la tuya desde cero."
            actionLabel="Crear rutina"
            onAction={createRoutine}
          />
        </Card>
      ) : (
        <View>
          <SectionHeader title="Mis rutinas" />
          <View style={styles.list}>
            {routines.map((r) => (
              <RoutineCard key={r.id} routine={r} />
            ))}
          </View>
          <Button
            label="Nueva rutina"
            icon={Plus}
            variant="secondary"
            onPress={createRoutine}
            style={styles.newButton}
          />
        </View>
      )}
    </Screen>
  );
}

function RoutineCard({ routine }: { routine: RoutineSummary }) {
  return (
    <Card
      tone={routine.isActive ? 'accent' : 'default'}
      onPress={() => router.push(`/routines/${routine.id}`)}
      accessibilityLabel={`${routine.name}${routine.isActive ? ', rutina activa' : ''}`}
      style={styles.row}
    >
      <View style={styles.flex}>
        <View style={styles.titleRow}>
          <AppText variant="heading" numberOfLines={1} style={styles.flexShrink}>
            {routine.name}
          </AppText>
          {routine.isActive ? (
            <View style={styles.badge}>
              <AppText variant="caption" style={{ color: colors.onAccent }}>
                Activa
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="caption" color="textMuted">
          {SPLIT_LABELS[routine.splitType]} · {routine.dayCount}{' '}
          {routine.dayCount === 1 ? 'día' : 'días'} · {routine.exerciseCount} ejercicios
        </AppText>
      </View>
      <ChevronRight size={20} color={colors.textFaint} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: spacing.xxs },
  flexShrink: { flexShrink: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  list: { gap: spacing.md },
  newButton: { marginTop: spacing.lg },
});
