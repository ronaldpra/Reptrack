import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Award, Lock } from 'lucide-react-native';
import { useCallback } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Card, Screen } from '@/components/ui';
import { achievementProgress, ACHIEVEMENTS } from '@/features/gamification/achievements';
import { useFocusData } from '@/hooks/useFocusData';
import { getGamificationOverview } from '@/repositories/gamification';
import { colors, radius, spacing } from '@/theme';
import { fromLocalDateKey } from '@/utils/dates';
import { formatNumber } from '@/utils/units';

const DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const TIER_COLORS = { 1: '#C08457', 2: '#C0C6CF', 3: '#E9C46A' } as const;

export default function AchievementsScreen() {
  const db = useSQLiteContext();
  const { data } = useFocusData(useCallback(() => getGamificationOverview(db), [db]));

  if (!data) {
    return (
      <Screen title="Logros" onBack={() => router.back()}>
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  const unlocked = new Map(data.unlocks.map((u) => [u.key, u]));
  // Unlocked first (newest first), then locked by closest to completion.
  const items = [...ACHIEVEMENTS].sort((a, b) => {
    const ua = unlocked.get(a.key);
    const ub = unlocked.get(b.key);
    if (ua && ub) return ub.localDate.localeCompare(ua.localDate);
    if (ua) return -1;
    if (ub) return 1;
    return achievementProgress(b, data.totals) - achievementProgress(a, data.totals);
  });

  return (
    <Screen
      title="Logros"
      subtitle={`${unlocked.size} de ${ACHIEVEMENTS.length} conseguidos`}
      onBack={() => router.back()}
    >
      {items.map((a) => {
        const u = unlocked.get(a.key);
        const p = achievementProgress(a, data.totals);
        const current = Math.min(data.totals[a.metric], a.target);
        const tint = TIER_COLORS[a.tier];
        return (
          <Card key={a.key} tone={u ? 'raised' : 'default'} style={styles.card}>
            <View style={[styles.icon, { backgroundColor: u ? `${tint}33` : colors.surface3 }]}>
              {u ? <Award size={22} color={tint} /> : <Lock size={18} color={colors.textFaint} />}
            </View>
            <View style={styles.flex}>
              <AppText variant="bodyStrong" color={u ? 'text' : 'textMuted'}>
                {a.title}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {a.description}
              </AppText>
              {u ? (
                <AppText variant="caption" color="accent">
                  Conseguido el {DATE.format(fromLocalDateKey(u.localDate))}
                </AppText>
              ) : (
                <View style={styles.progress}>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${p * 100}%` }]} />
                  </View>
                  <AppText variant="caption" color="textFaint">
                    {a.metric === 'volumeKg'
                      ? `${formatNumber(current / 1000, 1)} / ${a.target / 1000} t`
                      : `${current} / ${a.target}`}
                  </AppText>
                </View>
              )}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: spacing.xxs },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  track: {
    flex: 1,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface3,
    overflow: 'hidden',
  },
  fill: { height: 6, backgroundColor: colors.textMuted },
});
