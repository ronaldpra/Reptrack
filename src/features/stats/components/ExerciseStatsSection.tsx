import { useSQLiteContext } from 'expo-sqlite';
import { Dumbbell, Hash, Layers, Trophy } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BarChart, ChartCard, formatCompact, LineChart } from '@/components/charts';
import { AppText, SectionHeader, StatTile } from '@/components/ui';
import { useFocusData } from '@/hooks/useFocusData';
import { getExerciseSeries, type ExerciseSessionPoint } from '@/repositories/stats';
import { usePreferences } from '@/stores/preferences';
import { spacing } from '@/theme';
import { fromLocalDateKey } from '@/utils/dates';
import { formatNumber, kgToUnit } from '@/utils/units';

import { rangeFor, type PeriodKey } from '../aggregate';
import { OptionChips, PeriodChips } from './PeriodChips';

type Metric = 'e1rm' | 'top' | 'reps' | 'volume';

const METRICS: { key: Metric; label: string }[] = [
  { key: 'e1rm', label: '1RM estimado' },
  { key: 'top', label: 'Peso máximo' },
  { key: 'reps', label: 'Repeticiones' },
  { key: 'volume', label: 'Volumen' },
];

const DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

function valueOf(p: ExerciseSessionPoint, m: Metric): number | null {
  switch (m) {
    case 'e1rm':
      return p.bestE1rmKg;
    case 'top':
      return p.topWeightKg;
    case 'reps':
      return p.totalReps;
    case 'volume':
      return p.volumeKg;
  }
}

/** Records, estimated 1RM and per-session charts for one exercise. */
export function ExerciseStatsSection({ exerciseId }: { exerciseId: string }) {
  const db = useSQLiteContext();
  const unit = usePreferences((s) => s.weightUnit);
  const [period, setPeriod] = useState<PeriodKey>('all');
  const [metric, setMetric] = useState<Metric>('e1rm');
  const [selected, setSelected] = useState<number | null>(null);

  const { data } = useFocusData(
    useCallback(async () => {
      const [all, inRange] = await Promise.all([
        getExerciseSeries(db, exerciseId),
        getExerciseSeries(db, exerciseId, rangeFor(period)),
      ]);
      return { all, inRange };
    }, [db, exerciseId, period]),
  );

  if (!data || data.all.length === 0) return null;
  const { all, inRange } = data;

  const w = (kg: number) => `${formatNumber(kgToUnit(kg, unit), 1).replace('.', ',')} ${unit}`;
  const maxTop = Math.max(...all.map((p) => p.topWeightKg));
  const e1rms = all.map((p) => p.bestE1rmKg).filter((v): v is number => v !== null);
  const bestE1rm = e1rms.length ? Math.max(...e1rms) : null;
  const bestReps = Math.max(...all.map((p) => p.bestReps));

  const isWeight = metric !== 'reps';
  const display = (v: number) =>
    metric === 'reps'
      ? `${v} reps`
      : metric === 'volume'
        ? `${formatCompact(kgToUnit(v, unit))} ${unit}`
        : w(v);

  const points = inRange
    .map((p) => ({ p, v: valueOf(p, metric) }))
    .filter((x): x is { p: ExerciseSessionPoint; v: number } => x.v !== null);
  const chartData = points.map(({ p, v }) => ({
    key: p.workoutId,
    label: DATE.format(fromLocalDateKey(p.localDate)).replace('.', ''),
    value: isWeight ? kgToUnit(v, unit) : v,
    x: fromLocalDateKey(p.localDate).getTime(),
  }));
  const focus = points[selected ?? points.length - 1];

  return (
    <View style={styles.wrap}>
      <SectionHeader title="Estadísticas" />
      <View style={styles.row}>
        <StatTile label="Récord de peso" value={maxTop > 0 ? w(maxTop) : '—'} icon={Trophy} />
        <StatTile
          label="Mejor 1RM est."
          value={bestE1rm !== null ? w(bestE1rm) : '—'}
          icon={Dumbbell}
        />
      </View>
      <View style={styles.row}>
        <StatTile label="Récord de reps" value={String(bestReps)} unit="en una serie" icon={Hash} />
        <StatTile label="Sesiones" value={String(all.length)} icon={Layers} />
      </View>

      <PeriodChips
        value={period}
        onChange={(p) => {
          setPeriod(p);
          setSelected(null);
        }}
      />

      <ChartCard
        title={METRICS.find((m) => m.key === metric)?.label ?? ''}
        headline={focus ? display(focus.v) : '—'}
        headlineCaption={
          focus
            ? `${DATE.format(fromLocalDateKey(focus.p.localDate))}${selected === null ? ' (última sesión)' : ''}`
            : 'Sin sesiones en este periodo'
        }
        controls={
          <OptionChips
            options={METRICS}
            value={metric}
            onChange={(m) => {
              setMetric(m);
              setSelected(null);
            }}
          />
        }
        table={chartData.map((d, i) => ({
          key: d.key,
          label: d.label,
          value: display(points[i]?.v ?? 0),
        }))}
        footnote={
          metric === 'e1rm'
            ? 'Estimación de Epley con series de hasta 12 repeticiones. Orientativa, no un test máximo.'
            : metric === 'reps'
              ? 'Repeticiones totales de las series efectivas de cada sesión.'
              : undefined
        }
      >
        {chartData.length === 0 ? (
          <AppText variant="caption" color="textMuted">
            {metric === 'e1rm'
              ? 'Sin series de 12 repeticiones o menos con carga en este periodo.'
              : 'Sin datos en este periodo.'}
          </AppText>
        ) : metric === 'volume' ? (
          <BarChart
            data={chartData}
            onSelect={setSelected}
            accessibilityLabel="Volumen por sesión"
          />
        ) : (
          <LineChart
            data={chartData}
            onSelect={setSelected}
            accessibilityLabel={`${METRICS.find((m) => m.key === metric)?.label} por sesión`}
          />
        )}
      </ChartCard>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
});
