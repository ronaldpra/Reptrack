import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { BarChart, ChartCard, formatCompact, HBarList } from '@/components/charts';
import { AppText, Card, Screen, SectionHeader, StatTile } from '@/components/ui';
import { MUSCLE_LABELS } from '@/constants/labels';
import { bucketize, bucketModeFor, rangeFor, type PeriodKey } from '@/features/stats/aggregate';
import { PeriodChips } from '@/features/stats/components/PeriodChips';
import { BodyMap } from '@/features/muscles/BodyMap';
import { useFocusData } from '@/hooks/useFocusData';
import { getMuscleDays, getMuscleStats, listExercisesForMuscle } from '@/repositories/stats';
import { haptics } from '@/services/haptics';
import { usePreferences } from '@/stores/preferences';
import { colors, radius, spacing } from '@/theme';
import { MUSCLE_GROUPS, type MuscleGroup } from '@/types/domain';
import { daysBetween } from '@/utils/dates';
import { formatNumber, kgToUnit } from '@/utils/units';

/** Weekly-sets steps for the map color (sequential, one hue). */
const STEPS = [
  { min: 0.01, label: '< 4' },
  { min: 4, label: '4–7' },
  { min: 8, label: '8–11' },
  { min: 12, label: '≥ 12' },
] as const;

function level(setsPerWeek: number): number {
  if (setsPerWeek <= 0) return 0;
  const idx = STEPS.reduce((acc, s, i) => (setsPerWeek >= s.min ? i : acc), 0);
  return (idx + 1) / STEPS.length;
}

const dec = (n: number, d = 1) => formatNumber(n, d).replace('.', ',');

export default function MuscleMapScreen() {
  const db = useSQLiteContext();
  const unit = usePreferences((s) => s.weightUnit);
  const [period, setPeriod] = useState<PeriodKey>('4w');
  const [muscle, setMuscle] = useState<MuscleGroup>('chest');
  const [selectedBar, setSelectedBar] = useState<number | null>(null);

  const { data } = useFocusData(
    useCallback(async () => {
      const range = rangeFor(period);
      const [stats, days, exercises] = await Promise.all([
        getMuscleStats(db, range),
        getMuscleDays(db, muscle, range),
        listExercisesForMuscle(db, muscle, range),
      ]);
      return { range, stats, days, exercises };
    }, [db, period, muscle]),
  );

  if (!data) {
    return (
      <Screen title="Mapa muscular" onBack={() => router.back()}>
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  const { range, stats, days, exercises } = data;
  const firstDate = range.from ?? days[0]?.localDate ?? range.to;
  const weeks = Math.max(1, (daysBetween(firstDate, range.to) + 1) / 7);
  const byMuscle = new Map(stats.map((s) => [s.muscle, s]));
  const perWeek = (m: MuscleGroup) => (byMuscle.get(m)?.sets ?? 0) / weeks;
  const current = byMuscle.get(muscle);

  const select = (m: MuscleGroup) => {
    haptics.tap();
    setMuscle(m);
    setSelectedBar(null);
  };

  // Weekly (or monthly) sets for the selected muscle, zero-filled.
  const mode = bucketModeFor(period);
  const buckets = bucketize(
    days.map((d) => ({
      id: d.localDate,
      name: '',
      localDate: d.localDate,
      durationSeconds: 0,
      volumeKg: d.volumeKg,
      setCount: d.sets,
    })),
    range,
    mode,
  );
  const focus = buckets[selectedBar ?? buckets.length - 1];

  return (
    <Screen title="Mapa muscular" subtitle="Toca un músculo" onBack={() => router.back()}>
      <PeriodChips value={period} onChange={setPeriod} />

      <Card style={styles.card}>
        <BodyMap intensity={(m) => level(perWeek(m))} selected={muscle} onSelect={select} />
        <View style={styles.legend} accessibilityLabel="Leyenda: series por semana">
          <AppText variant="caption" color="textMuted">
            Series/sem.
          </AppText>
          <View style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: colors.surface3 }]} />
            <AppText variant="caption" color="textMuted">
              0
            </AppText>
          </View>
          {STEPS.map((s, i) => (
            <View key={s.label} style={styles.legendItem}>
              <View
                style={[
                  styles.swatch,
                  {
                    backgroundColor: colors.accent,
                    opacity: 0.25 + ((i + 1) / STEPS.length) * 0.75,
                  },
                ]}
              />
              <AppText variant="caption" color="textMuted">
                {s.label}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      <AppText variant="title">{MUSCLE_LABELS[muscle]}</AppText>
      <View style={styles.row}>
        <StatTile label="Series / semana" value={dec(perWeek(muscle))} />
        <StatTile label="Días / semana" value={dec((current?.days ?? 0) / weeks)} />
      </View>
      <View style={styles.row}>
        <StatTile
          label="Volumen"
          value={formatCompact(kgToUnit(current?.volumeKg ?? 0, unit))}
          unit={unit}
        />
        <StatTile label="Series totales" value={dec(current?.sets ?? 0)} />
      </View>
      <AppText variant="caption" color="textFaint">
        Series: músculo principal = 1, secundario = 0,5. Volumen y días: solo como principal.
      </AppText>

      {focus ? (
        <ChartCard
          title={mode === 'week' ? 'Series por semana' : 'Series por mes'}
          headline={dec(focus.sets)}
          headlineCaption={`${mode === 'week' ? 'Semana del' : 'Mes de'} ${focus.label}${selectedBar === null ? ' (actual)' : ''}`}
          table={buckets.map((b) => ({ key: b.key, label: b.label, value: dec(b.sets) }))}
        >
          <BarChart
            height={140}
            data={buckets.map((b) => ({ key: b.key, label: b.label, value: b.sets }))}
            onSelect={setSelectedBar}
            accessibilityLabel={`Series de ${MUSCLE_LABELS[muscle]} por periodo`}
          />
        </ChartCard>
      ) : null}

      <View>
        <SectionHeader title="Ejercicios relacionados" />
        <Card style={styles.list}>
          {exercises.length === 0 ? (
            <AppText variant="body" color="textMuted" style={styles.empty}>
              No has entrenado {MUSCLE_LABELS[muscle].toLowerCase()} en este periodo.
            </AppText>
          ) : (
            exercises.map((e, i) => (
              <Pressable
                key={e.exerciseId}
                accessibilityRole="button"
                onPress={() => router.push(`/exercises/${e.exerciseId}`)}
                style={[styles.item, i > 0 && styles.divider]}
              >
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {e.name}
                  </AppText>
                  <AppText variant="caption" color="textMuted">
                    {e.isPrimary ? 'Principal' : 'Secundario'} · {e.sessions}{' '}
                    {e.sessions === 1 ? 'sesión' : 'sesiones'} · {e.sets} series
                  </AppText>
                </View>
                <ChevronRight size={18} color={colors.textFaint} />
              </Pressable>
            ))
          )}
        </Card>
      </View>

      <Card style={styles.card}>
        <AppText variant="heading">Todos los grupos</AppText>
        <HBarList
          items={MUSCLE_GROUPS.map((m) => ({
            key: m,
            label: MUSCLE_LABELS[m],
            value: perWeek(m),
            valueLabel: dec(perWeek(m)),
          })).sort((a, b) => b.value - a.value)}
          selectedKey={muscle}
          onPress={(item) => select(item.key as MuscleGroup)}
        />
        <AppText variant="caption" color="textFaint">
          Media de series por semana en el periodo.
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 12, height: 12, borderRadius: radius.sm / 2 },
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
  empty: { paddingVertical: spacing.md },
});
