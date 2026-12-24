import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  CalendarCheck,
  CalendarDays,
  ChartLine,
  ChevronRight,
  Clock,
  Flame,
  Medal,
  PersonStanding,
  Repeat,
  Scale,
  Weight,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import {
  BarChart,
  ChartCard,
  formatCompact,
  HBarList,
  LineChart,
  type BarDatum,
} from '@/components/charts';
import {
  AppText,
  Card,
  EmptyState,
  NavRow,
  Screen,
  SectionHeader,
  StatTile,
} from '@/components/ui';
import { MUSCLE_LABELS } from '@/constants/labels';
import {
  bucketize,
  bucketModeFor,
  PERIODS,
  rangeFor,
  totals,
  weeklyStreak,
  type Bucket,
  type PeriodKey,
} from '@/features/stats/aggregate';
import { DemoBanner } from '@/features/demo/DemoBanner';
import { OptionChips, PeriodChips } from '@/features/stats/components/PeriodChips';
import { useFocusData } from '@/hooks/useFocusData';
import {
  getBodyWeightSeries,
  getMuscleStats,
  listTrainedExercises,
  listWorkoutDates,
  listWorkoutSummaries,
} from '@/repositories/stats';
import { usePreferences } from '@/stores/preferences';
import { colors, spacing } from '@/theme';
import { MUSCLE_GROUPS } from '@/types/domain';
import { daysBetween, formatDurationLong, fromLocalDateKey } from '@/utils/dates';
import { formatNumber, kgToUnit } from '@/utils/units';

type Metric = 'volume' | 'workouts' | 'duration' | 'sets';
type MuscleMetric = 'sets' | 'volume' | 'days';

const METRICS: { key: Metric; label: string }[] = [
  { key: 'volume', label: 'Volumen' },
  { key: 'workouts', label: 'Entrenamientos' },
  { key: 'sets', label: 'Series' },
  { key: 'duration', label: 'Tiempo' },
];

const MUSCLE_METRICS: { key: MuscleMetric; label: string }[] = [
  { key: 'sets', label: 'Series / semana' },
  { key: 'volume', label: 'Volumen' },
  { key: 'days', label: 'Días' },
];

const SHORT_DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

export default function ProgressScreen() {
  const db = useSQLiteContext();
  const unit = usePreferences((s) => s.weightUnit);
  const [period, setPeriod] = useState<PeriodKey>('12w');
  const [metric, setMetric] = useState<Metric>('volume');
  const [muscleMetric, setMuscleMetric] = useState<MuscleMetric>('sets');
  const [selectedBucket, setSelectedBucket] = useState<number | null>(null);
  const [selectedWeight, setSelectedWeight] = useState<number | null>(null);

  const { data, reload } = useFocusData(
    useCallback(async () => {
      const range = rangeFor(period);
      const [summaries, dates, muscles, exercises, bodyWeight] = await Promise.all([
        listWorkoutSummaries(db, range),
        listWorkoutDates(db),
        getMuscleStats(db, range),
        listTrainedExercises(db, range),
        getBodyWeightSeries(db, range),
      ]);
      return { range, summaries, dates, muscles, exercises, bodyWeight };
    }, [db, period]),
  );

  const changePeriod = (p: PeriodKey) => {
    setPeriod(p);
    setSelectedBucket(null);
    setSelectedWeight(null);
  };

  if (!data) {
    return (
      <Screen title="Progreso">
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  const { range, summaries, dates, muscles, exercises, bodyWeight } = data;
  const t = totals(summaries, range);
  const streak = weeklyStreak(dates);
  const mode = bucketModeFor(period);
  const buckets = bucketize(summaries, range, mode);
  const periodLabel = PERIODS.find((p) => p.key === period)?.label ?? '';
  const vol = (kg: number) => `${formatCompact(kgToUnit(kg, unit))} ${unit}`;

  const metricValue = (b: Bucket) =>
    metric === 'volume'
      ? kgToUnit(b.volumeKg, unit)
      : metric === 'workouts'
        ? b.workouts
        : metric === 'sets'
          ? b.sets
          : b.durationSeconds / 60;
  const formatMetric = (v: number) =>
    metric === 'volume'
      ? `${formatCompact(v)} ${unit}`
      : metric === 'duration'
        ? formatDurationLong(v * 60)
        : formatNumber(v, 0);

  const bars: BarDatum[] = buckets.map((b) => ({
    key: b.key,
    label: b.label,
    value: metricValue(b),
  }));
  const focusBucket = buckets[selectedBucket ?? buckets.length - 1];
  const bucketCaption = focusBucket
    ? `${mode === 'week' ? 'Semana del' : 'Mes de'} ${
        mode === 'week' ? SHORT_DATE.format(fromLocalDateKey(focusBucket.key)) : focusBucket.label
      }${selectedBucket === null ? ' (actual)' : ''}`
    : '';

  // Muscles: every group is listed so untrained ones are visible as zero.
  const weeks = Math.max(1, (daysBetween(range.from ?? dates[0] ?? range.to, range.to) + 1) / 7);
  const byMuscle = new Map(muscles.map((m) => [m.muscle, m]));
  const muscleItems = MUSCLE_GROUPS.map((m) => {
    const s = byMuscle.get(m);
    const value =
      muscleMetric === 'sets'
        ? (s?.sets ?? 0) / weeks
        : muscleMetric === 'volume'
          ? kgToUnit(s?.volumeKg ?? 0, unit)
          : (s?.days ?? 0);
    return {
      key: m,
      label: MUSCLE_LABELS[m],
      value,
      valueLabel:
        muscleMetric === 'sets'
          ? formatNumber(value, 1).replace('.', ',')
          : muscleMetric === 'volume'
            ? formatCompact(value)
            : String(value),
    };
  }).sort((a, b) => b.value - a.value);

  const weightPoints = bodyWeight.map((p) => ({
    key: p.localDate,
    label: SHORT_DATE.format(fromLocalDateKey(p.localDate)).replace('.', ''),
    value: kgToUnit(p.weightKg, unit),
    x: fromLocalDateKey(p.localDate).getTime(),
  }));
  const focusWeight = weightPoints[selectedWeight ?? weightPoints.length - 1];
  const firstWeight = weightPoints[0];

  return (
    <Screen title="Progreso" subtitle="Estadísticas de tus entrenamientos">
      <View style={styles.navs}>
        <NavRow
          icon={CalendarDays}
          title="Calendario"
          subtitle="Días entrenados y de descanso"
          onPress={() => router.push('/progress/calendar')}
        />
        <NavRow
          icon={PersonStanding}
          title="Mapa muscular"
          subtitle="Actividad por grupo muscular"
          onPress={() => router.push('/progress/muscles')}
        />
      </View>

      <DemoBanner onRemoved={reload} />
      <PeriodChips value={period} onChange={changePeriod} />

      {dates.length === 0 ? (
        <Card>
          <EmptyState
            icon={ChartLine}
            title="Sin entrenamientos todavía"
            message="Las estadísticas se calculan solo con tus sesiones registradas. Completa tu primer entrenamiento para empezar."
          />
        </Card>
      ) : (
        <>
          <View style={styles.grid}>
            <View style={styles.row}>
              <StatTile label="Entrenamientos" value={String(t.workouts)} icon={CalendarCheck} />
              <StatTile label="Tiempo" value={formatDurationLong(t.durationSeconds)} icon={Clock} />
            </View>
            <View style={styles.row}>
              <StatTile label="Volumen" value={vol(t.volumeKg)} icon={Weight} />
              <StatTile
                label="Media semanal"
                value={formatNumber(t.perWeek, 1).replace('.', ',')}
                unit="sesiones"
                icon={Repeat}
              />
            </View>
            <View style={styles.row}>
              <StatTile
                label="Racha actual"
                value={String(streak.current)}
                unit="semanas"
                icon={Flame}
              />
              <StatTile
                label="Mejor racha"
                value={String(streak.best)}
                unit="semanas"
                icon={Medal}
              />
            </View>
            <AppText variant="caption" color="textFaint">
              Racha = semanas seguidas con al menos un entrenamiento. La semana en curso no la
              rompe.
            </AppText>
          </View>

          <ChartCard
            title={mode === 'week' ? 'Evolución semanal' : 'Evolución mensual'}
            headline={focusBucket ? formatMetric(metricValue(focusBucket)) : '—'}
            headlineCaption={bucketCaption}
            controls={<OptionChips options={METRICS} value={metric} onChange={setMetric} />}
            table={buckets.map((b) => ({
              key: b.key,
              label: b.label,
              value: formatMetric(metricValue(b)),
            }))}
            footnote="Toca o desliza sobre las barras para ver cada periodo. Volumen = peso × repeticiones de series efectivas (sin calentamientos)."
          >
            <BarChart
              data={bars}
              onSelect={setSelectedBucket}
              accessibilityLabel={`Gráfico de ${METRICS.find((m) => m.key === metric)?.label} por ${mode === 'week' ? 'semana' : 'mes'}, ${periodLabel}`}
            />
          </ChartCard>

          <Card style={styles.section}>
            <AppText variant="heading">Grupos musculares</AppText>
            <OptionChips options={MUSCLE_METRICS} value={muscleMetric} onChange={setMuscleMetric} />
            <HBarList items={muscleItems} />
            <AppText variant="caption" color="textFaint">
              {muscleMetric === 'sets'
                ? 'Media de series efectivas por semana. Músculo principal = 1 serie, secundario = 0,5.'
                : muscleMetric === 'volume'
                  ? `Volumen (${unit}) de los ejercicios donde es el músculo principal.`
                  : 'Días distintos en que se entrenó como músculo principal.'}
            </AppText>
          </Card>
        </>
      )}

      {weightPoints.length > 0 && focusWeight ? (
        <ChartCard
          title="Peso corporal"
          headline={`${formatNumber(focusWeight.value, 1).replace('.', ',')} ${unit}`}
          headlineCaption={`${focusWeight.label}${
            firstWeight && focusWeight !== firstWeight
              ? ` · ${focusWeight.value - firstWeight.value >= 0 ? '+' : ''}${formatNumber(
                  focusWeight.value - firstWeight.value,
                  1,
                ).replace('.', ',')} ${unit} desde ${firstWeight.label}`
              : ''
          }`}
          table={weightPoints.map((p) => ({
            key: p.key,
            label: p.label,
            value: `${formatNumber(p.value, 1).replace('.', ',')} ${unit}`,
          }))}
        >
          <LineChart
            data={weightPoints}
            onSelect={setSelectedWeight}
            accessibilityLabel={`Evolución del peso corporal, ${periodLabel}`}
          />
        </ChartCard>
      ) : (
        <Card tone="raised" style={styles.inline}>
          <Scale size={18} color={colors.textMuted} />
          <AppText variant="caption" color="textMuted" style={styles.flex}>
            Registra tu peso corporal en Perfil para ver aquí su evolución.
          </AppText>
        </Card>
      )}

      {exercises.length > 0 ? (
        <View>
          <SectionHeader title="Ejercicios del periodo" />
          <Card style={styles.list}>
            {exercises.slice(0, 15).map((e, i) => (
              <Pressable
                key={e.exerciseId}
                accessibilityRole="button"
                onPress={() => router.push(`/exercises/${e.exerciseId}`)}
                style={[styles.exerciseRow, i > 0 && styles.divider]}
              >
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {e.name}
                  </AppText>
                  <AppText variant="caption" color="textMuted">
                    {MUSCLE_LABELS[e.primaryMuscle]} · {e.sessions}{' '}
                    {e.sessions === 1 ? 'sesión' : 'sesiones'} · {e.sets} series
                  </AppText>
                </View>
                <ChevronRight size={18} color={colors.textFaint} />
              </Pressable>
            ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  navs: { gap: spacing.sm },
  grid: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  section: { gap: spacing.md },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  list: { gap: 0, paddingVertical: spacing.xs },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
