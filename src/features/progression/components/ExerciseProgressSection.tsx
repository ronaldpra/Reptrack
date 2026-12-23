import { useSQLiteContext } from 'expo-sqlite';
import { ChartLine } from 'lucide-react-native';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, EmptyState, SectionHeader } from '@/components/ui';
import { useFocusData } from '@/hooks/useFocusData';
import { getActiveRoutineTargets, getExerciseHistories } from '@/repositories/history';
import { usePreferences } from '@/stores/preferences';
import { colors, spacing } from '@/theme';
import type { Exercise } from '@/types/models';
import { fromLocalDateKey } from '@/utils/dates';
import { formatNumber, kgToUnit } from '@/utils/units';

import { performanceScore, topWeight } from '../engine';
import { recommendationFor } from '../forExercise';
import { RecommendationBanner } from './RecommendationBanner';
import { StatusBadge } from './StatusBadge';

const DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: '2-digit' });

/** Status, next-session suggestion and recent sessions of one exercise. */
export function ExerciseProgressSection({ exercise }: { exercise: Exercise }) {
  const db = useSQLiteContext();
  const unit = usePreferences((s) => s.weightUnit);
  const increment = usePreferences((s) => s.weightIncrementKg);

  const { data } = useFocusData(
    useCallback(async () => {
      const [histories, targets] = await Promise.all([
        getExerciseHistories(db, [exercise.id], { limit: 8 }),
        getActiveRoutineTargets(db, exercise.id),
      ]);
      return { history: histories.get(exercise.id) ?? [], targets };
    }, [db, exercise.id]),
  );

  if (!data) return null;
  const { history, targets } = data;

  if (history.length === 0) {
    return (
      <View>
        <SectionHeader title="Progresión" />
        <Card>
          <EmptyState
            compact
            icon={ChartLine}
            title="Sin registros todavía"
            message="Cuando entrenes este ejercicio verás aquí su estado, la carga sugerida y tu evolución."
          />
        </Card>
      </View>
    );
  }

  const rec = recommendationFor(history, targets, exercise, increment);
  const w = (kg: number) => formatNumber(kgToUnit(kg, unit), 1);
  const newestFirst = [...history].reverse();

  return (
    <View style={styles.wrap}>
      <SectionHeader title="Progresión" />
      <Card style={styles.card}>
        <View style={styles.statusRow}>
          <StatusBadge status={rec.status} />
          {targets ? (
            <AppText variant="caption" color="textMuted">
              Objetivo {targets.repMin}–{targets.repMax}
              {targets.targetRir !== null ? ` · RIR ${targets.targetRir}` : ''}
            </AppText>
          ) : null}
        </View>
        <AppText variant="caption" color="textMuted">
          {rec.statusReason}
        </AppText>
        <RecommendationBanner recommendation={rec} unit={unit} />
      </Card>

      <SectionHeader title="Últimas sesiones" />
      <Card style={styles.card}>
        {newestFirst.map((s, i) => {
          const older = newestFirst[i + 1];
          const score = performanceScore(s);
          const delta = older ? score - performanceScore(older) : 0;
          const trendColor =
            !older || Math.abs(delta) < score * 0.01
              ? colors.textMuted
              : delta > 0
                ? colors.accent
                : colors.warning;
          const working = s.sets.filter((x) => x.setType !== 'warmup');
          return (
            <View key={s.workoutId} style={[styles.session, i > 0 && styles.divider]}>
              <View style={styles.sessionHead}>
                <AppText variant="bodyStrong">{DATE.format(fromLocalDateKey(s.localDate))}</AppText>
                <AppText variant="label" style={{ color: trendColor }}>
                  {topWeight(s) > 0 ? `${w(topWeight(s))} ${unit}` : 'Peso corporal'}
                </AppText>
              </View>
              <AppText variant="caption" color="textMuted">
                {working
                  .map((x) => `${w(x.weightKg)}×${x.reps}${x.rir !== null ? ` @${x.rir}` : ''}`)
                  .join(' · ')}
              </AppText>
            </View>
          );
        })}
        <AppText variant="caption" color="textFaint">
          Formato: peso × repeticiones @RIR. Color según el rendimiento frente a la sesión anterior.
        </AppText>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  card: { gap: spacing.md },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  session: { gap: spacing.xxs },
  divider: {
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  sessionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
