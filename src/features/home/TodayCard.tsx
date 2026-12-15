import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ClipboardList, Coffee, Dumbbell, Play } from 'lucide-react-native';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card } from '@/components/ui';
import { useFocusData } from '@/hooks/useFocusData';
import { useStartWorkout } from '@/features/workout/useStartWorkout';
import { getScheduledDay, listRoutines } from '@/repositories/routines';
import { getInProgressWorkoutId, getWorkoutSession } from '@/repositories/workouts';
import { spacing } from '@/theme';
import type { Weekday } from '@/types/domain';
import { isoWeekday } from '@/utils/dates';

/** "Today's workout" hero: scheduled day of the active routine, rest day, or setup prompt. */
export function TodayCard() {
  const db = useSQLiteContext();
  const { start, starting } = useStartWorkout();
  const { data } = useFocusData(
    useCallback(async () => {
      const [routines, scheduled, inProgressId] = await Promise.all([
        listRoutines(db),
        getScheduledDay(db, isoWeekday(new Date()) as Weekday),
        getInProgressWorkoutId(db),
      ]);
      return {
        inProgress: inProgressId ? await getWorkoutSession(db, inProgressId) : null,
        active: routines.find((r) => r.isActive) ?? null,
        hasAny: routines.length > 0,
        scheduled,
      };
    }, [db]),
  );

  if (!data)
    return (
      <Card tone="accent" style={styles.placeholder}>
        {null}
      </Card>
    );

  const { active, hasAny, scheduled, inProgress } = data;

  if (inProgress) {
    return (
      <Card tone="accent" style={styles.card}>
        <View style={styles.text}>
          <AppText variant="label" color="accent">
            ENTRENAMIENTO EN CURSO
          </AppText>
          <AppText variant="title">{inProgress.name}</AppText>
        </View>
        <Button
          label="Reanudar"
          icon={Play}
          size="lg"
          fullWidth
          onPress={() => router.push('/workout/active')}
        />
      </Card>
    );
  }

  if (scheduled) {
    const names = scheduled.exercises.slice(0, 3).map((e) => e.exerciseName);
    return (
      <Card tone="accent" style={styles.card}>
        <View style={styles.text}>
          <AppText variant="label" color="accent" numberOfLines={1}>
            ENTRENAMIENTO DE HOY · {scheduled.routineName.toUpperCase()}
          </AppText>
          <AppText variant="title">{scheduled.name}</AppText>
          <AppText variant="body" color="textMuted" numberOfLines={2}>
            {scheduled.exercises.length === 0
              ? 'Este día aún no tiene ejercicios.'
              : `${scheduled.exercises.length} ejercicios · ${names.join(', ')}${
                  scheduled.exercises.length > 3 ? '…' : ''
                }`}
          </AppText>
        </View>
        <Button
          label="Comenzar entrenamiento"
          icon={Play}
          size="lg"
          fullWidth
          loading={starting}
          disabled={scheduled.exercises.length === 0}
          onPress={() => start(scheduled.id)}
        />
        <Button
          label="Ver o editar el día"
          variant="ghost"
          onPress={() => router.push(`/routines/day/${scheduled.id}`)}
        />
      </Card>
    );
  }

  if (active) {
    return (
      <Card tone="accent" style={styles.card}>
        <View style={styles.text}>
          <AppText variant="label" color="accent" numberOfLines={1}>
            HOY · {active.name.toUpperCase()}
          </AppText>
          <AppText variant="heading">Día de descanso</AppText>
          <AppText variant="body" color="textMuted">
            No hay ningún día de tu rutina activa asignado a hoy.
          </AppText>
        </View>
        <Button
          label="Ver rutina"
          icon={Coffee}
          variant="secondary"
          fullWidth
          onPress={() => router.push(`/routines/${active.id}`)}
        />
      </Card>
    );
  }

  return (
    <Card tone="accent" style={styles.card}>
      <View style={styles.text}>
        <AppText variant="label" color="accent">
          ENTRENAMIENTO DE HOY
        </AppText>
        <AppText variant="heading">
          {hasAny ? 'Ninguna rutina activa' : 'Sin rutina programada'}
        </AppText>
        <AppText variant="body" color="textMuted">
          {hasAny
            ? 'Activa una rutina para ver aquí la sesión de cada día.'
            : 'Crea una rutina y asígnale días para ver aquí tu sesión de hoy.'}
        </AppText>
      </View>
      <Button
        label={hasAny ? 'Ir a Rutinas' : 'Crear rutina'}
        icon={hasAny ? ClipboardList : Dumbbell}
        size="lg"
        fullWidth
        onPress={() => (hasAny ? router.navigate('/routines') : router.push('/routines/new'))}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  text: { gap: spacing.xs },
  placeholder: { height: 180 },
});
