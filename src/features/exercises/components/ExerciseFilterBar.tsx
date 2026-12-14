import { Search, X } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Chip } from '@/components/ui';
import { EQUIPMENT_LABELS, MUSCLE_LABELS } from '@/constants/labels';
import { colors, radius, spacing, touch, typography } from '@/theme';
import { EQUIPMENT, MUSCLE_GROUPS } from '@/types/domain';

import type { ExerciseFilters } from '../filter';

type Props = {
  filters: ExerciseFilters;
  onChange: (patch: Partial<ExerciseFilters>) => void;
};

export function ExerciseFilterBar({ filters, onChange }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.search}>
        <Search size={18} color={colors.textMuted} />
        <TextInput
          value={filters.query}
          onChangeText={(query) => onChange({ query })}
          placeholder="Buscar ejercicio, músculo o equipo"
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          style={styles.input}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Buscar ejercicios"
        />
        {filters.query ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Borrar búsqueda"
            hitSlop={12}
            onPress={() => onChange({ query: '' })}
          >
            <X size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        keyboardShouldPersistTaps="handled"
      >
        <Chip
          label="Todos"
          selected={filters.muscle === null}
          onPress={() => onChange({ muscle: null })}
        />
        {MUSCLE_GROUPS.map((m) => (
          <Chip
            key={m}
            label={MUSCLE_LABELS[m]}
            selected={filters.muscle === m}
            onPress={() => onChange({ muscle: filters.muscle === m ? null : m })}
          />
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        keyboardShouldPersistTaps="handled"
      >
        <Chip
          label="Cualquier equipo"
          selected={filters.equipment === null}
          onPress={() => onChange({ equipment: null })}
        />
        {EQUIPMENT.map((eq) => (
          <Chip
            key={eq}
            label={EQUIPMENT_LABELS[eq]}
            selected={filters.equipment === eq}
            onPress={() => onChange({ equipment: filters.equipment === eq ? null : eq })}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm, paddingBottom: spacing.sm },
  search: {
    marginHorizontal: spacing.lg,
    minHeight: touch.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: { ...typography.body, flex: 1, color: colors.text, paddingVertical: spacing.sm },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg },
});
