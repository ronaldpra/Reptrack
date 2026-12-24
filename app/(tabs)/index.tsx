import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  CalendarCheck,
  ChevronRight,
  Clock,
  Flame,
  History,
  Trophy,
  Weight,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BarChart, ChartCard, formatCompact } from '@/components/charts';
import { AppText, Card, EmptyState, Screen, SectionHeader, StatTile } from '@/components/ui';
import { DemoBanner } from '@/features/demo/DemoBanner';
import { TodayCard } from '@/features/home/TodayCard';
import { bucketize, rangeFor, totals, weeklyStreak } from '@/features/stats/aggregate';
import { RECORD_LABELS } from '@/features/workout/records';
import { useFocusData } from '@/hooks/useFocusData';
import { listRecentRecords, listWorkoutDates, listWorkoutSummaries } from '@/repositories/stats';
import { usePreferences } from '@/stores/preferences';
import { useProfileStore } from '@/stores/profile';
import { colors, spacing } from '@/theme';
import {
  formatDurationLong,
  formatLongDate,
  fromLocalDateKey,
  greetingFor,
  startOfWeek,
  toLocalDateKey,
} from '@/utils/dates';
import { formatNumber, kgToUnit } from '@/utils/units';

const SHORT_DATE = new Intl.DateTimeFormat('es-ES', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

export default function HomeScreen() {
  const db = useSQLiteContext();
  const now = new Date();
  const name = useProfileStore((s) => s.profile?.name);
  const unit = usePreferences((s) => s.weightUnit);
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);

  const { data, reload } = useFocusData(
    useCallback(async () => {
      const today = new Date();
      const weekRange = { from: toLocalDateKey(startOfWeek(today)), to: toLocalDateKey(today) };
      const trendRange = rangeFor('12w', today);
      const [week, trend, recent, dates, records] = await Promise.all([
        listWorkoutSummaries(db, weekRange),
        listWorkoutSummaries(db, { from: trendRange.from, to: trendRange.to }),
        listWorkoutSummaries(db, { from: null, to: trendRange.to }, 3),
        listWorkoutDates(db),
        listRecentRecords(db, 5),
      ]);
      // Last 8 weeks for the summary chart.
      const weeks = bucketize(trend, trendRange, 'week').slice(-8);
      return { week: totals(week, weekRange), weeks, recent, streak: weeklyStreak(dates), records };
    }, [db]),
  );

  const vol = (kg: number) => formatCompact(kgToUnit(kg, unit));
  const focusWeek = data?.weeks[selectedWeek ?? (data?.weeks.length ?? 1) - 1];

  return (
    <Screen
      subtitle={formatLongDate(now)}
      title={name ? `${greetingFor(now)}, ${name}` : greetingFor(now)}
    >
      <TodayCard />
      <DemoBanner onRemoved={reload} />

      <View>
        <SectionHeader title="Esta semana" />
        <View style={styles.grid}>
          <View style={styles.row}>
            <StatTile
              label="Entrenamientos"
              value={String(data?.week.workouts ?? 0)}
              icon={CalendarCheck}
            />
            <StatTile
              label="Tiempo"
              value={formatDurationLong(data?.week.durationSeconds ?? 0)}
              icon={Clock}
            />
          </View>
          <View style={styles.row}>
            <StatTile
              label="Volumen"
              value={vol(data?.week.volumeKg ?? 0)}
              unit={unit}
              icon={Weight}
            />
            <StatTile
              label="Racha"
              value={String(data?.streak.current ?? 0)}
              unit={data?.streak.current === 1 ? 'semana' : 'semanas'}
              icon={Flame}
            />
          </View>
        </View>
      </View>

      {data && data.weeks.some((w) => w.workouts > 0) && focusWeek ? (
        <ChartCard
          title="Volumen semanal"
          headline={`${vol(focusWeek.volumeKg)} ${unit}`}
          headlineCaption={`Semana del ${focusWeek.label}${selectedWeek === null ? ' (actual)' : ''} · ${focusWeek.workouts} ${focusWeek.workouts === 1 ? 'sesión' : 'sesiones'}`}
          table={data.weeks.map((w) => ({
            key: w.key,
            label: w.label,
            value: `${vol(w.volumeKg)} ${unit}`,
          }))}
        >
          <BarChart
            height={132}
            data={data.weeks.map((w) => ({
              key: w.key,
              label: w.label,
              value: kgToUnit(w.volumeKg, unit),
            }))}
            onSelect={setSelectedWeek}
            accessibilityLabel="Volumen de las últimas 8 semanas"
          />
        </ChartCard>
      ) : null}

      <View>
        <SectionHeader
          title="Últimos entrenamientos"
          actionLabel={data && data.recent.length > 0 ? 'Progreso' : undefined}
          onAction={() => router.navigate('/progress')}
        />
        {data && data.recent.length > 0 ? (
          <Card style={styles.list}>
            {data.recent.map((w, i) => (
              <Pressable
                key={w.id}
                accessibilityRole="button"
                onPress={() => router.push(`/workout/summary/${w.id}`)}
                style={[styles.item, i > 0 && styles.divider]}
              >
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {w.name}
                  </AppText>
                  <AppText variant="caption" color="textMuted">
                    {SHORT_DATE.format(fromLocalDateKey(w.localDate))} ·{' '}
                    {formatDurationLong(w.durationSeconds)} · {w.setCount} series ·{' '}
                    {vol(w.volumeKg)} {unit}
                  </AppText>
                </View>
                <ChevronRight size={18} color={colors.textFaint} />
              </Pressable>
            ))}
          </Card>
        ) : (
          <Card>
            <EmptyState
              compact
              icon={History}
              title="Aún no hay entrenamientos"
              message="Cuando completes tu primera sesión aparecerá aquí."
            />
          </Card>
        )}
      </View>

      <View>
        <SectionHeader title="Récords recientes" />
        {data && data.records.length > 0 ? (
          <Card style={styles.list}>
            {data.records.map((r, i) => (
              <Pressable
                key={`${r.exerciseId}-${r.recordType}-${i}`}
                accessibilityRole="button"
                onPress={() => router.push(`/exercises/${r.exerciseId}`)}
                style={[styles.item, i > 0 && styles.divider]}
              >
                <Trophy size={16} color={colors.accent} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {r.exerciseName}
                  </AppText>
                  <AppText variant="caption" color="textMuted">
                    {RECORD_LABELS[r.recordType]} ·{' '}
                    {SHORT_DATE.format(fromLocalDateKey(r.localDate))}
                  </AppText>
                </View>
                <AppText variant="bodyStrong">
                  {r.recordType === 'max_reps'
                    ? `${r.value} reps`
                    : `${formatNumber(kgToUnit(r.value, unit), 1).replace('.', ',')} ${unit}`}
                </AppText>
              </Pressable>
            ))}
          </Card>
        ) : (
          <Card>
            <EmptyState
              compact
              icon={Trophy}
              title="Sin récords todavía"
              message="Tus mejores marcas se registran solas a partir de tu segunda sesión de cada ejercicio."
            />
          </Card>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  list: { paddingVertical: spacing.xs },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  flex: { flex: 1, gap: spacing.xxs },
});
