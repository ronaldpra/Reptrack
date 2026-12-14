import { router } from 'expo-router';
import { Pencil } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, IconButton } from '@/components/ui';
import {
  EQUIPMENT_LABELS,
  EXPERIENCE_LABELS,
  GOAL_LABELS,
  WEEKDAY_SHORT_LABELS,
} from '@/constants/labels';
import { usePreferences } from '@/stores/preferences';
import { colors, radius, spacing } from '@/theme';
import type { UserProfile } from '@/types/models';
import { formatLength, formatWeight } from '@/utils/units';

export function ProfileSummaryCard({ profile }: { profile: UserProfile }) {
  const weightUnit = usePreferences((s) => s.weightUnit);
  const lengthUnit = usePreferences((s) => s.lengthUnit);

  const stats: { label: string; value: string }[] = [
    { label: 'Edad', value: profile.age === null ? '—' : `${profile.age} años` },
    {
      label: 'Altura',
      value: profile.heightCm === null ? '—' : formatLength(profile.heightCm, lengthUnit, 0),
    },
    {
      label: 'Peso',
      value: profile.bodyWeightKg === null ? '—' : formatWeight(profile.bodyWeightKg, weightUnit),
    },
  ];

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <AppText variant="title" style={{ color: colors.onAccent }}>
            {profile.name.charAt(0).toUpperCase()}
          </AppText>
        </View>
        <View style={styles.identity}>
          <AppText variant="heading" numberOfLines={1}>
            {profile.name}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {EXPERIENCE_LABELS[profile.experience]} · {GOAL_LABELS[profile.goal]}
          </AppText>
        </View>
        <IconButton
          icon={Pencil}
          label="Editar perfil"
          onPress={() => router.push('/profile/edit')}
        />
      </View>

      <View style={styles.stats}>
        {stats.map((s) => (
          <View key={s.label} style={styles.stat}>
            <AppText variant="caption" color="textMuted">
              {s.label}
            </AppText>
            <AppText variant="bodyStrong">{s.value}</AppText>
          </View>
        ))}
      </View>

      <View style={styles.days} accessibilityLabel="Días de entrenamiento">
        {WEEKDAY_SHORT_LABELS.map((d, i) => {
          const on = profile.trainingDays.includes(i as never);
          return (
            <View key={d + i} style={[styles.day, on && styles.dayOn]}>
              <AppText variant="caption" style={{ color: on ? colors.onAccent : colors.textFaint }}>
                {d}
              </AppText>
            </View>
          );
        })}
      </View>

      <AppText variant="caption" color="textMuted">
        {profile.equipment.map((e) => EQUIPMENT_LABELS[e]).join(' · ')}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: { flex: 1, gap: spacing.xxs },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: {
    flex: 1,
    backgroundColor: colors.surface2,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xxs,
  },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: colors.accent },
});
