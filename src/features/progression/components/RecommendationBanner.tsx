import { ChevronDown, ChevronUp, Lightbulb, TrendingUp, TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';
import type { WeightUnit } from '@/types/domain';
import { formatNumber, kgToUnit } from '@/utils/units';

import type { Recommendation } from '../engine';
import { StatusBadge } from './StatusBadge';

type Props = {
  recommendation: Recommendation;
  unit: WeightUnit;
  /** Present only while there are uncompleted sets to fill. */
  onApply?: (weightKg: number) => void;
  /** Weight already applied to the pending sets (hides the button). */
  appliedWeightKg?: number | null;
};

/**
 * Suggestion for the next sets. Never applied automatically: the user taps "Usar".
 */
export function RecommendationBanner({ recommendation: r, unit, onApply, appliedWeightKg }: Props) {
  const [open, setOpen] = useState(false);
  if (r.action === 'no_data') return null;

  const w = (kg: number) => `${formatNumber(kgToUnit(kg, unit), 1)} ${unit}`;
  const increase = r.action === 'increase';
  const Icon = increase ? TrendingUp : Lightbulb;
  const title =
    r.weightKg === null
      ? ''
      : increase
        ? `Sugerencia: ${w(r.weightKg)} (+${formatNumber(kgToUnit(r.deltaKg, unit), 2)})`
        : `Sugerencia: ${w(r.weightKg)} · ${r.repGoal} reps`;
  const alreadyApplied =
    r.weightKg !== null && appliedWeightKg !== undefined && appliedWeightKg === r.weightKg;

  return (
    <View style={[styles.wrap, increase && styles.wrapIncrease]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}. ${open ? 'Ocultar motivo' : 'Ver motivo'}`}
        onPress={() => setOpen((o) => !o)}
        style={styles.header}
      >
        <Icon size={16} color={increase ? colors.accent : colors.info} />
        <AppText variant="label" style={styles.title} numberOfLines={2}>
          {title}
        </AppText>
        {open ? (
          <ChevronUp size={16} color={colors.textMuted} />
        ) : (
          <ChevronDown size={16} color={colors.textMuted} />
        )}
      </Pressable>

      {open ? (
        <View style={styles.body}>
          <AppText variant="caption" color="textMuted">
            {r.reason}
          </AppText>
          <View style={styles.statusRow}>
            <StatusBadge status={r.status} />
            {r.status === 'stagnation' ? <TriangleAlert size={14} color={colors.warning} /> : null}
          </View>
          {r.status === 'stagnation' || r.status === 'stable' ? (
            <AppText variant="caption" color="textFaint">
              {r.statusReason}
            </AppText>
          ) : null}
          <AppText variant="caption" color="textFaint">
            Basado solo en tus registros. Es una orientación, no una garantía de resultados.
          </AppText>
        </View>
      ) : null}

      {onApply && r.weightKg !== null && !alreadyApplied ? (
        <Button
          label={`Usar ${w(r.weightKg)} en las series pendientes`}
          variant={increase ? 'primary' : 'secondary'}
          onPress={() => onApply(r.weightKg as number)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
    padding: spacing.md,
    marginHorizontal: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.infoSoft,
  },
  wrapIncrease: { backgroundColor: colors.accentSoft },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
  body: { gap: spacing.sm },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
