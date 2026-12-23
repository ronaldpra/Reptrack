import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

import { STATUS_LABELS, type ExerciseStatus } from '../engine';

const TONE: Record<ExerciseStatus, { bg: string; fg: string }> = {
  progressing: { bg: colors.accentSoft, fg: colors.accent },
  stable: { bg: colors.infoSoft, fg: colors.info },
  stagnation: { bg: colors.warningSoft, fg: colors.warning },
  insufficient: { bg: colors.surface3, fg: colors.textMuted },
};

export function StatusBadge({ status }: { status: ExerciseStatus }) {
  const tone = TONE[status];
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]}>
      <AppText variant="caption" style={{ color: tone.fg }}>
        {STATUS_LABELS[status]}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
});
