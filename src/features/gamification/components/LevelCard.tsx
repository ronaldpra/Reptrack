import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Award, ChevronRight, Shield } from 'lucide-react-native';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Card } from '@/components/ui';
import { useFocusData } from '@/hooks/useFocusData';
import { getGamificationOverview } from '@/repositories/gamification';
import { colors, radius, spacing } from '@/theme';

import { ACHIEVEMENTS } from '../achievements';
import { XP } from '../xp';

/** Account level, XP to next level and entry points to achievements and ranks. */
export function LevelCard() {
  const db = useSQLiteContext();
  const { data } = useFocusData(useCallback(() => getGamificationOverview(db), [db]));
  if (!data) return null;

  const { account, unlocks, exercises } = data;
  const ranked = [...exercises.values()].filter((e) => e.progress.index > 0).length;

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <View style={styles.levelCircle}>
          <AppText variant="title" style={{ color: colors.onAccent }}>
            {account.level}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText variant="heading">Nivel {account.level}</AppText>
          <AppText variant="caption" color="textMuted">
            {account.xp} XP · faltan {account.needed - account.current} para el nivel{' '}
            {account.level + 1}
          </AppText>
        </View>
      </View>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ now: Math.round(account.progress * 100), min: 0, max: 100 }}
      >
        <View style={[styles.fill, { width: `${account.progress * 100}%` }]} />
      </View>
      <AppText variant="caption" color="textFaint">
        XP: {XP.set} por serie efectiva · {XP.workout} por entrenamiento · {XP.record} por récord.
      </AppText>

      <Row
        icon={<Award size={18} color={colors.accent} />}
        label="Logros"
        value={`${unlocks.length}/${ACHIEVEMENTS.length}`}
        onPress={() => router.push('/profile/achievements')}
      />
      <Row
        icon={<Shield size={18} color={colors.accent} />}
        label="Rangos por ejercicio"
        value={`${ranked} con rango`}
        onPress={() => router.push('/profile/ranks')}
      />
    </Card>
  );
}

function Row({
  icon,
  label,
  value,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row} hitSlop={4}>
      {icon}
      <AppText variant="bodyStrong" style={styles.flex}>
        {label}
      </AppText>
      <AppText variant="label" color="textMuted">
        {value}
      </AppText>
      <ChevronRight size={18} color={colors.textFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  levelCircle: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surface3,
    overflow: 'hidden',
  },
  fill: { height: 8, borderRadius: radius.pill, backgroundColor: colors.accent },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
