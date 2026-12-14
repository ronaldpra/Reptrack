import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';

export type StatTileProps = {
  label: string;
  value: string;
  unit?: string;
  icon?: LucideIcon;
};

export function StatTile({ label, value, unit, icon: Icon }: StatTileProps) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value} ${unit ?? ''}`}>
      <View style={styles.header}>
        {Icon ? <Icon size={14} color={colors.textMuted} strokeWidth={2.2} /> : null}
        <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.label}>
          {label}
        </AppText>
      </View>
      <View style={styles.valueRow}>
        <AppText variant="number" numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </AppText>
        {unit ? (
          <AppText variant="label" color="textMuted" style={styles.unit}>
            {unit}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  label: { flexShrink: 1 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  unit: { marginBottom: 2 },
});
