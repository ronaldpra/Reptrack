import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronRight, Shield } from 'lucide-react-native';
import { useCallback } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Card, EmptyState, Screen } from '@/components/ui';
import { RankBadge } from '@/features/gamification/components/RankBadge';
import { formatScore } from '@/features/gamification/format';
import { RANK_LABELS } from '@/features/gamification/standards';
import { useFocusData } from '@/hooks/useFocusData';
import { getGamificationOverview } from '@/repositories/gamification';
import { listExercises } from '@/repositories/exercises';
import { colors, radius, spacing } from '@/theme';

export default function RanksScreen() {
  const db = useSQLiteContext();
  const { data } = useFocusData(
    useCallback(async () => {
      const [overview, exercises] = await Promise.all([
        getGamificationOverview(db),
        listExercises(db),
      ]);
      const names = new Map(exercises.map((e) => [e.id, e.name]));
      return [...overview.exercises.values()]
        .map((s) => ({ ...s, name: names.get(s.exerciseId) ?? 'Ejercicio eliminado' }))
        .sort(
          (a, b) =>
            b.progress.index - a.progress.index || b.progress.progress - a.progress.progress,
        );
    }, [db]),
  );

  return (
    <Screen title="Rangos" subtitle="Uno por ejercicio entrenado" onBack={() => router.back()}>
      {!data ? (
        <ActivityIndicator color={colors.accent} />
      ) : data.length === 0 ? (
        <Card>
          <EmptyState
            icon={Shield}
            title="Sin rangos todavía"
            message="Cada ejercicio que entrenes empieza en Hierro y sube según tu rendimiento registrado."
          />
        </Card>
      ) : (
        <>
          <AppText variant="caption" color="textMuted">
            Los rangos no comparan ejercicios entre sí: cada uno usa su propio estándar. Abre un
            ejercicio para ver cómo se calcula.
          </AppText>
          {data.map((s) => (
            <Pressable
              key={s.exerciseId}
              accessibilityRole="button"
              onPress={() => router.push(`/exercises/${s.exerciseId}`)}
            >
              <Card style={styles.row}>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {s.name}
                  </AppText>
                  <AppText variant="caption" color="textMuted" numberOfLines={1}>
                    {s.needsBodyWeight
                      ? 'Falta tu peso corporal para calcularlo'
                      : s.score !== null
                        ? formatScore(s.standard, s.score)
                        : 'Sin marca puntuable'}
                  </AppText>
                  {s.progress.next ? (
                    <View style={styles.progressRow}>
                      <View style={styles.track}>
                        <View style={[styles.fill, { width: `${s.progress.progress * 100}%` }]} />
                      </View>
                      <AppText variant="caption" color="textFaint">
                        {RANK_LABELS[s.progress.next]}
                      </AppText>
                    </View>
                  ) : null}
                </View>
                <RankBadge rank={s.progress.rank} />
                <ChevronRight size={18} color={colors.textFaint} />
              </Card>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: spacing.xxs },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  track: {
    flex: 1,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surface3,
    overflow: 'hidden',
  },
  fill: { height: 4, backgroundColor: colors.accent },
});
