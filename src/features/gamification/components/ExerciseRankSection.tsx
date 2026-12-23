import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Card, SectionHeader } from '@/components/ui';
import { useFocusData } from '@/hooks/useFocusData';
import { getLatestBodyWeightKg } from '@/repositories/bodyMeasurements';
import { getGamificationOverview } from '@/repositories/gamification';
import { usePreferences } from '@/stores/preferences';
import { useProfileStore } from '@/stores/profile';
import { colors, radius, spacing } from '@/theme';
import { fromLocalDateKey } from '@/utils/dates';

import { formatRequirement, formatScore } from '../format';
import { RANK_LABELS, RANKS, STANDARDS, type RankKey } from '../standards';
import { RankBadge, RANK_COLORS } from './RankBadge';

const DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

/** Current rank of an exercise, how it is calculated, what the next rank needs, and history. */
export function ExerciseRankSection({ exerciseId }: { exerciseId: string }) {
  const db = useSQLiteContext();
  const unit = usePreferences((s) => s.weightUnit);
  const sex = useProfileStore((s) => s.profile?.sex ?? null);
  const [showTable, setShowTable] = useState(false);

  const { data } = useFocusData(
    useCallback(async () => {
      const [overview, bw] = await Promise.all([
        getGamificationOverview(db),
        getLatestBodyWeightKg(db),
      ]);
      return { state: overview.exercises.get(exerciseId) ?? null, bw };
    }, [db, exerciseId]),
  );

  if (!data?.state) return null;
  const { state, bw } = data;
  const standard = STANDARDS[state.standard];
  const { progress } = state;

  return (
    <View style={styles.wrap}>
      <SectionHeader title="Rango" />
      <Card style={styles.card}>
        <View style={styles.top}>
          <RankBadge rank={progress.rank} size="lg" />
          <View style={styles.levelBox}>
            <AppText variant="caption" color="textMuted">
              Nivel
            </AppText>
            <AppText variant="heading">{state.level.level}</AppText>
          </View>
        </View>

        <AppText variant="body" color="textMuted">
          {state.needsBodyWeight
            ? 'Este rango se calcula en relación a tu peso corporal. Regístralo en Perfil para calcularlo.'
            : state.score !== null
              ? `Mejor marca: ${formatScore(state.standard, state.score)}`
              : 'Aún sin marca puntuable.'}
        </AppText>

        {progress.next && progress.nextThreshold !== null && !state.needsBodyWeight ? (
          <View style={styles.next}>
            <View style={styles.nextHead}>
              <AppText variant="label">Siguiente: {RANK_LABELS[progress.next]}</AppText>
              <AppText variant="caption" color="textMuted">
                {Math.round(progress.progress * 100)} %
              </AppText>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  {
                    width: `${progress.progress * 100}%`,
                    backgroundColor: RANK_COLORS[progress.next],
                  },
                ]}
              />
            </View>
            <AppText variant="caption" color="textMuted">
              Necesitas {formatRequirement(state.standard, progress.nextThreshold, bw, unit)}
            </AppText>
          </View>
        ) : progress.next === null ? (
          <AppText variant="label" color="accent">
            Rango máximo alcanzado.
          </AppText>
        ) : null}

        <View style={styles.xpRow}>
          <AppText variant="caption" color="textFaint">
            {state.xp} XP en este ejercicio · Estándar: {standard.label}
          </AppText>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showTable }}
          onPress={() => setShowTable((v) => !v)}
          hitSlop={8}
        >
          <AppText variant="label" color="accent">
            {showTable ? 'Ocultar cómo se calcula' : 'Cómo se calcula'}
          </AppText>
        </Pressable>

        {showTable ? (
          <View style={styles.table}>
            <AppText variant="caption" color="textMuted">
              {standard.kind === 'personal'
                ? 'Este ejercicio no tiene un estándar absoluto (máquinas y poleas varían entre gimnasios). El rango mide cuánto ha mejorado tu 1RM estimado desde tu primera sesión.'
                : standard.kind === 'reps'
                  ? 'Se mide por tus repeticiones máximas en una serie.'
                  : 'Se compara tu 1RM estimado (Epley, series de hasta 12 reps) con tu peso corporal (PC) en la fecha de la sesión. Son referencias aproximadas de tablas públicas, no normas.'}
              {sex === 'female' &&
              (standard.kind === 'strength' || standard.kind === 'bodyweightLoad')
                ? ' Umbrales ajustados (×0,7) según el sexo indicado en tu perfil.'
                : ''}
            </AppText>
            {state.thresholds.map((t, i) => {
              const rank = RANKS[i + 1] as RankKey;
              const reached = progress.index >= i + 1;
              return (
                <View key={rank} style={styles.tableRow}>
                  <RankBadge rank={rank} size="sm" />
                  <AppText
                    variant="caption"
                    color={reached ? 'text' : 'textMuted'}
                    style={styles.flex}
                    numberOfLines={2}
                  >
                    {formatRequirement(state.standard, t, bw, unit)}
                  </AppText>
                  <AppText variant="caption" color={reached ? 'accent' : 'textFaint'}>
                    {reached ? '✓' : ''}
                  </AppText>
                </View>
              );
            })}
          </View>
        ) : null}
      </Card>

      {state.history.length > 1 ? (
        <Card style={styles.card}>
          <AppText variant="label" color="textMuted">
            Evolución del rango
          </AppText>
          {[...state.history].reverse().map((h, i) => (
            <View key={`${h.rank}-${h.workoutId}-${i}`} style={styles.historyRow}>
              <RankBadge rank={h.rank} size="sm" />
              <AppText variant="caption" color="textMuted">
                {DATE.format(fromLocalDateKey(h.localDate))}
              </AppText>
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  card: { gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  levelBox: { alignItems: 'flex-end' },
  next: { gap: spacing.xs },
  nextHead: { flexDirection: 'row', justifyContent: 'space-between' },
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surface3,
    overflow: 'hidden',
  },
  fill: { height: 8, borderRadius: radius.pill },
  xpRow: { flexDirection: 'row' },
  table: { gap: spacing.sm },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  historyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flex: { flex: 1 },
});
