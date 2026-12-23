import { Shield } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

import { RANK_LABELS, type RankKey } from '../standards';

/** Decorative tint per rank. The rank name is always printed, so color is never alone. */
export const RANK_COLORS: Record<RankKey, string> = {
  iron: '#8A8A93',
  bronze: '#C08457',
  silver: '#C0C6CF',
  gold: '#E9C46A',
  platinum: '#8FD3C7',
  diamond: '#7FB7FF',
  elite: colors.accent,
};

export function RankBadge({ rank, size = 'md' }: { rank: RankKey; size?: 'sm' | 'md' | 'lg' }) {
  const tint = RANK_COLORS[rank];
  const icon = size === 'lg' ? 34 : size === 'md' ? 18 : 14;
  if (size === 'lg') {
    return (
      <View style={styles.lg} accessible accessibilityLabel={`Rango ${RANK_LABELS[rank]}`}>
        <Shield size={icon} color={tint} fill={`${tint}33`} strokeWidth={2} />
        <AppText variant="title" style={{ color: colors.text }}>
          {RANK_LABELS[rank]}
        </AppText>
      </View>
    );
  }
  return (
    <View
      style={[styles.pill, { borderColor: `${tint}88` }]}
      accessible
      accessibilityLabel={`Rango ${RANK_LABELS[rank]}`}
    >
      <Shield size={icon} color={tint} fill={`${tint}33`} />
      <AppText variant={size === 'sm' ? 'caption' : 'label'}>{RANK_LABELS[rank]}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    backgroundColor: colors.surface2,
  },
  lg: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
