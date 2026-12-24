import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronLeft, ChevronRight, Coffee } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Card, IconButton, Screen, StatTile } from '@/components/ui';
import { formatCompact } from '@/components/charts';
import { WEEKDAY_SHORT_LABELS } from '@/constants/labels';
import { monthGrid, monthRange, restDays } from '@/features/calendar/month';
import { useFocusData } from '@/hooks/useFocusData';
import { listWorkoutSummaries } from '@/repositories/stats';
import { haptics } from '@/services/haptics';
import { usePreferences } from '@/stores/preferences';
import { colors, radius, spacing } from '@/theme';
import { formatDurationLong, fromLocalDateKey, toLocalDateKey } from '@/utils/dates';
import { kgToUnit } from '@/utils/units';

const MONTH = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' });
const DAY = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

export default function CalendarScreen() {
  const db = useSQLiteContext();
  const unit = usePreferences((s) => s.weightUnit);
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState<string | null>(toLocalDateKey(today));

  const { data } = useFocusData(
    useCallback(
      () => listWorkoutSummaries(db, monthRange(cursor.year, cursor.month)),
      [db, cursor.year, cursor.month],
    ),
  );

  const shiftMonth = (delta: number) => {
    haptics.tap();
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
    setSelected(null);
  };

  const byDate = new Map<string, NonNullable<typeof data>>();
  for (const w of data ?? []) {
    const list = byDate.get(w.localDate) ?? [];
    list.push(w);
    byDate.set(w.localDate, list);
  }
  const trained = new Set(byDate.keys());
  const todayKey = toLocalDateKey(today);
  const isCurrentMonth = cursor.year === today.getFullYear() && cursor.month === today.getMonth();
  const monthTitle = MONTH.format(new Date(cursor.year, cursor.month, 1));
  const duration = (data ?? []).reduce((s, w) => s + w.durationSeconds, 0);
  const volume = (data ?? []).reduce((s, w) => s + w.volumeKg, 0);
  const dayWorkouts = selected ? (byDate.get(selected) ?? []) : [];

  return (
    <Screen title="Calendario" onBack={() => router.back()}>
      <View style={styles.monthNav}>
        <IconButton icon={ChevronLeft} label="Mes anterior" onPress={() => shiftMonth(-1)} />
        <AppText variant="heading" style={styles.monthTitle}>
          {monthTitle.charAt(0).toUpperCase() + monthTitle.slice(1)}
        </AppText>
        <IconButton
          icon={ChevronRight}
          label="Mes siguiente"
          onPress={() => shiftMonth(1)}
          disabled={isCurrentMonth}
        />
      </View>

      <Card style={styles.calendar}>
        <View style={styles.week}>
          {WEEKDAY_SHORT_LABELS.map((d, i) => (
            <AppText key={d + i} variant="caption" color="textFaint" style={styles.dayHeader}>
              {d}
            </AppText>
          ))}
        </View>
        {monthGrid(cursor.year, cursor.month).map((week) => (
          <View key={week[0]?.key} style={styles.week}>
            {week.map((day) => {
              const workouts = byDate.get(day.key);
              const isSelected = day.key === selected;
              const isFuture = day.key > todayKey;
              return (
                <Pressable
                  key={day.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected, disabled: !day.inMonth }}
                  accessibilityLabel={`${DAY.format(fromLocalDateKey(day.key))}${
                    workouts
                      ? `, ${workouts.length} entrenamiento`
                      : day.inMonth && !isFuture
                        ? ', descanso'
                        : ''
                  }`}
                  disabled={!day.inMonth}
                  onPress={() => setSelected(day.key)}
                  style={[
                    styles.cell,
                    workouts && styles.cellTrained,
                    isSelected && styles.cellSelected,
                  ]}
                >
                  <AppText
                    variant="label"
                    style={{
                      color: !day.inMonth
                        ? colors.surface3
                        : workouts
                          ? colors.onAccent
                          : isFuture
                            ? colors.textFaint
                            : colors.text,
                    }}
                  >
                    {day.day}
                  </AppText>
                  {day.key === todayKey ? (
                    <View style={[styles.todayDot, workouts && styles.todayDotOn]} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
        <AppText variant="caption" color="textFaint">
          Días en verde: entrenados. El resto, hasta hoy, cuentan como descanso.
        </AppText>
      </Card>

      <View style={styles.row}>
        <StatTile label="Entrenados" value={String(trained.size)} unit="días" />
        <StatTile
          label="Descanso"
          value={String(restDays(cursor.year, cursor.month, trained, today))}
          unit="días"
        />
      </View>
      <View style={styles.row}>
        <StatTile label="Tiempo" value={formatDurationLong(duration)} />
        <StatTile label="Volumen" value={formatCompact(kgToUnit(volume, unit))} unit={unit} />
      </View>

      {selected ? (
        <Card style={styles.dayCard}>
          <AppText variant="heading">
            {(() => {
              const t = DAY.format(fromLocalDateKey(selected));
              return t.charAt(0).toUpperCase() + t.slice(1);
            })()}
          </AppText>
          {dayWorkouts.length === 0 ? (
            <View style={styles.rest}>
              <Coffee size={18} color={colors.textMuted} />
              <AppText variant="body" color="textMuted">
                {selected > todayKey ? 'Día futuro.' : 'Día de descanso.'}
              </AppText>
            </View>
          ) : (
            dayWorkouts.map((w) => (
              <Pressable
                key={w.id}
                accessibilityRole="button"
                onPress={() => router.push(`/workout/summary/${w.id}`)}
                style={styles.workoutRow}
              >
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{w.name}</AppText>
                  <AppText variant="caption" color="textMuted">
                    {formatDurationLong(w.durationSeconds)} · {w.setCount} series ·{' '}
                    {formatCompact(kgToUnit(w.volumeKg, unit))} {unit}
                  </AppText>
                </View>
                <ChevronRight size={18} color={colors.textFaint} />
              </Pressable>
            ))
          )}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  monthNav: { flexDirection: 'row', alignItems: 'center' },
  monthTitle: { flex: 1, textAlign: 'center' },
  calendar: { gap: spacing.xs },
  week: { flexDirection: 'row', gap: spacing.xs },
  dayHeader: { flex: 1, textAlign: 'center' },
  cell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
  },
  cellTrained: { backgroundColor: colors.accent },
  cellSelected: { borderWidth: 2, borderColor: colors.text },
  todayDot: {
    position: 'absolute',
    bottom: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  todayDotOn: { backgroundColor: colors.onAccent },
  row: { flexDirection: 'row', gap: spacing.md },
  dayCard: { gap: spacing.md },
  rest: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  workoutRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 },
  flex: { flex: 1, gap: spacing.xxs },
});
