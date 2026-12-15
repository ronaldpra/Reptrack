import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ClipboardList, Play, Plus, Timer, Zap } from 'lucide-react-native';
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
import { WEEKDAY_LABELS } from '@/constants/labels';
import { ElapsedTime } from '@/features/workout/components/ElapsedTime';
import { useStartWorkout } from '@/features/workout/useStartWorkout';
import { useFocusData } from '@/hooks/useFocusData';
import {
  getRoutineDetail,
  listRoutines,
  type RoutineDayDetail,
  type RoutineDetail,
} from '@/repositories/routines';
import { getInProgressWorkoutId, getWorkoutSession } from '@/repositories/workouts';
import { colors, radius, spacing } from '@/theme';
import { isoWeekday } from '@/utils/dates';

export default function TrainScreen() {
  const db = useSQLiteContext();
  const { start, starting } = useStartWorkout();
  const { data, error, reload } = useFocusData(
    useCallback(async () => {
      const inProgressId = await getInProgressWorkoutId(db);
      const [inProgress, summaries] = await Promise.all([
        inProgressId ? getWorkoutSession(db, inProgressId) : null,
        listRoutines(db),
      ]);
      const details = (await Promise.all(summaries.map((r) => getRoutineDetail(db, r.id)))).filter(
        (r): r is RoutineDetail => r !== null,
      );
      return { inProgress, routines: details };
    }, [db]),
  );

  if (error) {
    return (
      <Screen title="Entrenar">
        <EmptyState
          icon={Timer}
          title="No se pudo cargar"
          message={error}
          actionLabel="Reintentar"
          onAction={reload}
        />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen title="Entrenar">
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  const { inProgress, routines } = data;
  const active = routines.find((r) => r.isActive) ?? null;
  const others = routines.filter((r) => !r.isActive);
  const today = isoWeekday(new Date());

  if (inProgress) {
    const done = inProgress.exercises.reduce(
      (n, e) => n + e.sets.filter((s) => s.isCompleted).length,
      0,
    );
    const total = inProgress.exercises.reduce((n, e) => n + e.sets.length, 0);
    return (
      <Screen title="Entrenar" subtitle="Tienes una sesión abierta">
        <Card tone="accent" style={styles.resume}>
          <AppText variant="label" color="accent">
            ENTRENAMIENTO EN CURSO
          </AppText>
          <AppText variant="title">{inProgress.name}</AppText>
          <View style={styles.inline}>
            <ElapsedTime
              variant="bodyStrong"
              color={inProgress.pausedAt ? 'warning' : 'text'}
              startedAt={inProgress.startedAt}
              pausedAt={inProgress.pausedAt}
              pausedSeconds={inProgress.pausedSeconds}
            />
            <AppText variant="body" color="textMuted">
              · {done}/{total} series{inProgress.pausedAt ? ' · en pausa' : ''}
            </AppText>
          </View>
          <Button
            label="Reanudar"
            icon={Play}
            size="lg"
            fullWidth
            onPress={() => router.push('/workout/active')}
          />
        </Card>
        <AppText variant="caption" color="textMuted" align="center">
          Cada serie se guarda al completarla. Termina o descarta esta sesión para empezar otra.
        </AppText>
      </Screen>
    );
  }

  return (
    <Screen title="Entrenar" subtitle="Elige qué vas a hacer hoy">
      {routines.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="No tienes rutinas"
            message="Crea una rutina para entrenar con objetivos y seguimiento, o empieza un entrenamiento libre."
            actionLabel="Crear rutina"
            onAction={() => router.push('/routines/new')}
          />
        </Card>
      ) : null}

      {active ? (
        <View>
          <SectionHeader
            title={active.name}
            actionLabel="Editar"
            onAction={() => router.push(`/routines/${active.id}`)}
          />
          <View style={styles.list}>
            {active.days.map((day) => (
              <DayRow
                key={day.id}
                day={day}
                isToday={day.weekday === today}
                disabled={starting}
                onStart={() => start(day.id)}
              />
            ))}
          </View>
        </View>
      ) : null}

      <Button
        label="Entrenamiento libre"
        icon={Zap}
        variant="secondary"
        loading={starting}
        onPress={() => start(null)}
      />

      {others.map((r) => (
        <View key={r.id}>
          <SectionHeader title={r.name} />
          <View style={styles.list}>
            {r.days.map((day) => (
              <DayRow
                key={day.id}
                day={day}
                isToday={false}
                disabled={starting}
                onStart={() => start(day.id)}
              />
            ))}
          </View>
        </View>
      ))}

      {routines.length > 0 ? (
        <Button
          label="Nueva rutina"
          icon={Plus}
          variant="ghost"
          onPress={() => router.push('/routines/new')}
        />
      ) : null}
    </Screen>
  );
}

function DayRow({
  day,
  isToday,
  disabled,
  onStart,
}: {
  day: RoutineDayDetail;
  isToday: boolean;
  disabled: boolean;
  onStart: () => void;
}) {
  const count = day.exercises.length;
  return (
    <Card tone={isToday ? 'accent' : 'default'} style={styles.dayRow}>
      <View style={styles.flex}>
        <View style={styles.inline}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
            {day.name}
          </AppText>
          {isToday ? (
            <View style={styles.today}>
              <AppText variant="caption" style={{ color: colors.onAccent }}>
                Hoy
              </AppText>
            </View>
          ) : day.weekday !== null ? (
            <AppText variant="caption" color="textMuted">
              {WEEKDAY_LABELS[day.weekday]}
            </AppText>
          ) : null}
        </View>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {count === 0
            ? 'Sin ejercicios'
            : `${count} ejercicios · ${day.exercises.map((e) => e.exerciseName).join(', ')}`}
        </AppText>
      </View>
      <IconButton
        icon={Play}
        label={`Empezar ${day.name}`}
        variant="accent"
        size={52}
        onPress={onStart}
        disabled={disabled}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  resume: { gap: spacing.sm },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  list: { gap: spacing.sm },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: spacing.xxs },
  shrink: { flexShrink: 1 },
  today: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
});
