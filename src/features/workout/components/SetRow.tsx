import { Check } from 'lucide-react-native';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/ui';
import { haptics } from '@/services/haptics';
import { colors, radius, spacing, typography } from '@/theme';
import type { WeightUnit } from '@/types/domain';
import type { SetType, WorkoutSet } from '@/types/models';
import { formatNumber, kgToUnit } from '@/utils/units';

import {
  parseDraftLoose,
  resolveSet,
  weightToInput,
  type SetDraft,
  type Suggestion,
} from '../setInput';

export const SET_ROW_HEIGHT = 52;

const TYPE_TAG: Record<SetType, string | null> = {
  working: null,
  warmup: 'C',
  dropset: 'D',
  failure: 'F',
};

type Props = {
  set: WorkoutSet;
  /** Display number among working sets (warm-ups show "C"). */
  label: string;
  previousLabel: string | null;
  suggestion: Suggestion;
  unit: WeightUnit;
  onComplete: (
    set: WorkoutSet,
    values: { weightKg: number; reps: number; rir: number | null },
  ) => void;
  onUncomplete: (set: WorkoutSet) => void;
  onSaveDraft: (
    set: WorkoutSet,
    values: { weightKg: number | null; reps: number | null; rir: number | null },
  ) => void;
  onOpenMenu: (set: WorkoutSet) => void;
};

/**
 * One set: tap ✓ to log. Empty fields use the greyed suggestion (last session),
 * so repeating last week's numbers is a single tap.
 */
export const SetRow = memo(function SetRow({
  set,
  label,
  previousLabel,
  suggestion,
  unit,
  onComplete,
  onUncomplete,
  onSaveDraft,
  onOpenMenu,
}: Props) {
  const [draft, setDraft] = useState<SetDraft>({
    weight: weightToInput(set.weightKg, unit),
    reps: set.reps === null ? '' : String(set.reps),
    rir: set.rir === null ? '' : String(set.rir),
  });
  const [errorField, setErrorField] = useState<keyof SetDraft | null>(null);

  // Follow weight changes made outside this row (e.g. an applied recommendation).
  // Typed values round-trip to the same number, so user input is never overwritten.
  const [syncedWeight, setSyncedWeight] = useState(set.weightKg);
  if (set.weightKg !== syncedWeight) {
    setSyncedWeight(set.weightKg);
    if (!set.isCompleted) setDraft((d) => ({ ...d, weight: weightToInput(set.weightKg, unit) }));
  }

  const edit = (patch: Partial<SetDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setErrorField(null);
  };

  /** Persist partially typed values so they survive an app kill. */
  const saveDraft = () => {
    if (!set.isCompleted) onSaveDraft(set, parseDraftLoose(draft, unit));
  };

  const toggle = () => {
    if (set.isCompleted) {
      haptics.tap();
      onUncomplete(set);
      return;
    }
    const r = resolveSet(draft, suggestion, unit);
    if (!r.ok) {
      haptics.warning();
      setErrorField(r.field);
      return;
    }
    // Show the logged values in the inputs (they may come from the suggestion).
    setDraft({
      weight: weightToInput(r.weightKg, unit),
      reps: String(r.reps),
      rir: r.rir === null ? '' : String(r.rir),
    });
    haptics.success();
    onComplete(set, r);
  };

  const done = set.isCompleted;
  const tag = TYPE_TAG[set.setType];
  const weightPlaceholder =
    suggestion.weightKg === null ? unit : formatNumber(kgToUnit(suggestion.weightKg, unit), 1);
  const repsPlaceholder = suggestion.reps === null ? 'reps' : String(suggestion.reps);

  return (
    <View style={[styles.row, done && styles.rowDone]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Serie ${label}, opciones`}
        onPress={() => onOpenMenu(set)}
        hitSlop={4}
        style={[styles.num, tag ? styles.numTagged : null]}
      >
        <AppText variant="bodyStrong" style={{ color: tag ? colors.warning : colors.text }}>
          {tag ?? label}
        </AppText>
      </Pressable>

      <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.prev}>
        {previousLabel ?? '—'}
      </AppText>

      <TextInput
        value={draft.weight}
        onChangeText={(weight) => edit({ weight })}
        onEndEditing={saveDraft}
        placeholder={weightPlaceholder}
        placeholderTextColor={colors.textFaint}
        keyboardType="decimal-pad"
        selectTextOnFocus
        editable={!done}
        maxLength={6}
        accessibilityLabel={`Peso serie ${label} en ${unit}`}
        style={[styles.input, styles.weight, errorField === 'weight' && styles.inputError]}
      />
      <TextInput
        value={draft.reps}
        onChangeText={(reps) => edit({ reps })}
        onEndEditing={saveDraft}
        placeholder={repsPlaceholder}
        placeholderTextColor={colors.textFaint}
        keyboardType="number-pad"
        selectTextOnFocus
        editable={!done}
        maxLength={3}
        accessibilityLabel={`Repeticiones serie ${label}`}
        style={[styles.input, styles.reps, errorField === 'reps' && styles.inputError]}
      />
      <TextInput
        value={draft.rir}
        onChangeText={(rir) => edit({ rir })}
        onEndEditing={saveDraft}
        placeholder="RIR"
        placeholderTextColor={colors.textFaint}
        keyboardType="number-pad"
        selectTextOnFocus
        editable={!done}
        maxLength={2}
        accessibilityLabel={`RIR serie ${label}`}
        style={[styles.input, styles.rir, errorField === 'rir' && styles.inputError]}
      />

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={done ? `Desmarcar serie ${label}` : `Completar serie ${label}`}
        onPress={toggle}
        hitSlop={6}
        style={[styles.check, done && styles.checkDone]}
      >
        <Check size={22} color={done ? colors.onAccent : colors.textMuted} strokeWidth={3} />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    height: SET_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
  },
  rowDone: { backgroundColor: colors.accentSoft },
  num: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numTagged: { backgroundColor: colors.warningSoft },
  prev: { flex: 1, textAlign: 'center' },
  input: {
    ...typography.bodyStrong,
    fontVariant: ['tabular-nums'],
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.surface2,
    color: colors.text,
    textAlign: 'center',
    paddingVertical: 0,
    paddingHorizontal: spacing.xs,
  },
  inputError: { borderWidth: 1.5, borderColor: colors.danger },
  weight: { width: 68 },
  reps: { width: 52 },
  rir: { width: 44 },
  check: {
    width: 44,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDone: { backgroundColor: colors.accent },
});
