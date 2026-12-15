import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  CalendarDays,
  ChevronRight,
  CircleAlert,
  Copy,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react-native';
import { useCallback } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  EmptyState,
  PressableScale,
  Screen,
  SectionHeader,
  SortableList,
} from '@/components/ui';
import { SPLIT_LABELS, WEEKDAY_LABELS } from '@/constants/labels';
import { useFocusData } from '@/hooks/useFocusData';
import {
  addRoutineDay,
  deleteRoutine,
  duplicateRoutine,
  getRoutineDetail,
  reorderRoutineDays,
  setActiveRoutine,
  type RoutineDayDetail,
} from '@/repositories/routines';
import { haptics } from '@/services/haptics';
import { colors, radius, spacing } from '@/theme';

const DAY_ROW_HEIGHT = 76;

export default function RoutineDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const {
    data: routine,
    error,
    reload,
  } = useFocusData(useCallback(() => getRoutineDetail(db, id), [db, id]));

  const run = async (action: () => Promise<void>, failure: string) => {
    try {
      await action();
    } catch (e) {
      Alert.alert(failure, e instanceof Error ? e.message : String(e));
    }
  };

  if (error || routine === null) {
    return (
      <Screen title="Rutina" onBack={() => router.back()}>
        <EmptyState
          icon={CircleAlert}
          title="Rutina no encontrada"
          message={error ?? 'Puede que se haya eliminado.'}
        />
      </Screen>
    );
  }
  if (!routine) {
    return (
      <Screen title="Rutina" onBack={() => router.back()}>
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  const toggleActive = () =>
    run(async () => {
      await setActiveRoutine(db, routine.isActive ? null : routine.id);
      haptics.success();
      await reload();
    }, 'No se pudo cambiar la rutina activa');

  const duplicate = () =>
    run(async () => {
      const copyId = await duplicateRoutine(db, routine.id);
      haptics.success();
      router.replace(`/routines/${copyId}`);
    }, 'No se pudo duplicar');

  const remove = () =>
    Alert.alert(
      'Eliminar rutina',
      `¿Eliminar «${routine.name}» con todos sus días? Tu historial de entrenamientos se conserva.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () =>
            run(async () => {
              await deleteRoutine(db, routine.id);
              router.back();
            }, 'No se pudo eliminar'),
        },
      ],
    );

  const addDay = () =>
    run(async () => {
      const dayId = await addRoutineDay(db, routine.id, `Día ${routine.days.length + 1}`);
      router.push(`/routines/day/${dayId}`);
    }, 'No se pudo añadir el día');

  const reorder = (orderedIds: string[]) =>
    run(async () => {
      await reorderRoutineDays(db, routine.id, orderedIds);
      await reload();
    }, 'No se pudo reordenar');

  return (
    <Screen
      title={routine.name}
      subtitle={SPLIT_LABELS[routine.splitType]}
      onBack={() => router.back()}
    >
      {routine.description ? (
        <AppText variant="body" color="textMuted">
          {routine.description}
        </AppText>
      ) : null}

      <Card tone={routine.isActive ? 'accent' : 'default'} style={styles.activeCard}>
        <Star
          size={20}
          color={routine.isActive ? colors.accent : colors.textMuted}
          fill={routine.isActive ? colors.accent : 'transparent'}
        />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">
            {routine.isActive ? 'Rutina activa' : 'Rutina inactiva'}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {routine.isActive
              ? 'Sus días programados aparecen en Inicio y Entrenar.'
              : 'Actívala para que sus días aparezcan en Inicio.'}
          </AppText>
        </View>
        <Button
          label={routine.isActive ? 'Desactivar' : 'Activar'}
          variant={routine.isActive ? 'secondary' : 'primary'}
          onPress={toggleActive}
        />
      </Card>

      <View>
        <SectionHeader title={`Días (${routine.days.length})`} />
        {routine.days.length === 0 ? (
          <Card>
            <EmptyState
              compact
              icon={CalendarDays}
              title="Sin días"
              message="Añade al menos un día de entrenamiento."
            />
          </Card>
        ) : (
          <SortableList
            data={routine.days}
            itemHeight={DAY_ROW_HEIGHT}
            onReorder={reorder}
            itemLabel={(d) => d.name}
            renderItem={(day) => <DayRow day={day} />}
          />
        )}
        <Button
          label="Añadir día"
          icon={Plus}
          variant="secondary"
          onPress={addDay}
          style={styles.addDay}
        />
      </View>

      <View style={styles.actions}>
        <Button
          label="Editar"
          icon={Pencil}
          variant="secondary"
          style={styles.flex}
          onPress={() => router.push({ pathname: '/routines/edit', params: { id: routine.id } })}
        />
        <Button
          label="Duplicar"
          icon={Copy}
          variant="secondary"
          style={styles.flex}
          onPress={duplicate}
        />
      </View>
      <Button label="Eliminar rutina" icon={Trash2} variant="danger" onPress={remove} />
    </Screen>
  );
}

function DayRow({ day }: { day: RoutineDayDetail }) {
  const count = day.exercises.length;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${day.name}, ${count} ejercicios`}
      onPress={() => router.push(`/routines/day/${day.id}`)}
      activeScale={0.985}
      style={styles.dayRow}
    >
      <View style={[styles.weekday, day.weekday !== null && styles.weekdayOn]}>
        <AppText
          variant="label"
          style={{ color: day.weekday !== null ? colors.onAccent : colors.textFaint }}
        >
          {day.weekday !== null ? (WEEKDAY_LABELS[day.weekday] ?? '').slice(0, 3) : '—'}
        </AppText>
      </View>
      <View style={styles.flex}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {day.name}
        </AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {count === 0 ? 'Sin ejercicios' : day.exercises.map((e) => e.exerciseName).join(' · ')}
        </AppText>
      </View>
      <ChevronRight size={18} color={colors.textFaint} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xxs },
  activeCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dayRow: {
    flex: 1,
    marginVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  weekday: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayOn: { backgroundColor: colors.accent },
  addDay: { marginTop: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.md },
});
