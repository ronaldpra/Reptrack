import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Chip, OptionCard, TextField } from '@/components/ui';
import {
  EQUIPMENT_LABELS,
  EXPERIENCE_LABELS,
  GOAL_LABELS,
  SEX_LABELS,
  WEEKDAY_LABELS,
  WEEKDAY_SHORT_LABELS,
} from '@/constants/labels';
import { haptics } from '@/services/haptics';
import { colors, radius, spacing } from '@/theme';
import { toggleIn } from '@/utils/array';
import {
  EQUIPMENT,
  EXPERIENCE_LEVELS,
  LENGTH_UNITS,
  SEXES,
  TRAINING_GOALS,
  WEIGHT_UNITS,
  type ExperienceLevel,
  type TrainingGoal,
  type Weekday,
} from '@/types/domain';

import { type DraftErrors, type ProfileDraft, type Units } from '../form';

export type SectionProps = {
  draft: ProfileDraft;
  errors: DraftErrors;
  units: Units;
  onChange: (patch: Partial<ProfileDraft>) => void;
};

const EXPERIENCE_HINTS: Record<ExperienceLevel, string> = {
  beginner: 'Menos de 1 año entrenando de forma constante',
  intermediate: 'Entre 1 y 3 años con técnica consolidada',
  advanced: 'Más de 3 años y progresión lenta',
};

const GOAL_HINTS: Record<TrainingGoal, string> = {
  hypertrophy: 'Ganar masa muscular, rangos de 6–15 repeticiones',
  strength: 'Mover más peso, rangos de 3–6 repeticiones',
  fat_loss: 'Mantener músculo mientras reduces grasa',
  maintenance: 'Conservar el nivel actual',
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
      {message}
    </AppText>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <AppText variant="label" color="textMuted">
        {label}
      </AppText>
      {children}
    </View>
  );
}

export function BasicsSection({ draft, errors, onChange }: SectionProps) {
  return (
    <View style={styles.section}>
      <TextField
        label="Nombre"
        placeholder="¿Cómo te llamas?"
        value={draft.name}
        onChangeText={(name) => onChange({ name })}
        error={errors.name}
        autoCapitalize="words"
        autoComplete="name"
        maxLength={40}
        returnKeyType="next"
      />
      <TextField
        label="Edad (opcional)"
        placeholder="Años"
        value={draft.age}
        onChangeText={(age) => onChange({ age })}
        error={errors.age}
        keyboardType="number-pad"
        maxLength={3}
      />
      <Group label="Sexo (opcional)">
        <View style={styles.wrap}>
          {SEXES.map((s) => (
            <Chip
              key={s}
              label={SEX_LABELS[s]}
              selected={draft.sex === s}
              onPress={() => onChange({ sex: draft.sex === s ? null : s })}
            />
          ))}
        </View>
      </Group>
    </View>
  );
}

export function BodySection({
  draft,
  errors,
  units,
  onChange,
  onUnitsChange,
}: SectionProps & { onUnitsChange: (units: Units) => void }) {
  return (
    <View style={styles.section}>
      <Group label="Unidades">
        <View style={styles.wrap}>
          {WEIGHT_UNITS.map((w) => (
            <Chip
              key={w}
              label={w}
              selected={units.weight === w}
              onPress={() => onUnitsChange({ ...units, weight: w })}
            />
          ))}
          <View style={styles.divider} />
          {LENGTH_UNITS.map((l) => (
            <Chip
              key={l}
              label={l}
              selected={units.length === l}
              onPress={() => onUnitsChange({ ...units, length: l })}
            />
          ))}
        </View>
      </Group>
      <TextField
        label="Altura (opcional)"
        placeholder={units.length === 'cm' ? 'Ej. 175' : 'Ej. 69'}
        value={draft.height}
        onChangeText={(height) => onChange({ height })}
        error={errors.height}
        keyboardType="decimal-pad"
        suffix={units.length}
        maxLength={6}
      />
      <TextField
        label="Peso corporal (opcional)"
        placeholder={units.weight === 'kg' ? 'Ej. 75,5' : 'Ej. 165'}
        value={draft.bodyWeight}
        onChangeText={(bodyWeight) => onChange({ bodyWeight })}
        error={errors.bodyWeight}
        keyboardType="decimal-pad"
        suffix={units.weight}
        maxLength={6}
      />
      <AppText variant="caption" color="textMuted">
        El peso corporal se usa para calcular la fuerza relativa de tus rangos. Se guarda como la
        primera entrada de tu evolución corporal.
      </AppText>
    </View>
  );
}

export function GoalsSection({ draft, errors, onChange }: SectionProps) {
  return (
    <View style={styles.section}>
      <Group label="Nivel de experiencia">
        {EXPERIENCE_LEVELS.map((lvl) => (
          <OptionCard
            key={lvl}
            label={EXPERIENCE_LABELS[lvl]}
            description={EXPERIENCE_HINTS[lvl]}
            selected={draft.experience === lvl}
            onPress={() => onChange({ experience: lvl })}
          />
        ))}
        <FieldError message={errors.experience} />
      </Group>
      <Group label="Objetivo principal">
        {TRAINING_GOALS.map((g) => (
          <OptionCard
            key={g}
            label={GOAL_LABELS[g]}
            description={GOAL_HINTS[g]}
            selected={draft.goal === g}
            onPress={() => onChange({ goal: g })}
          />
        ))}
        <FieldError message={errors.goal} />
      </Group>
    </View>
  );
}

export function ScheduleSection({ draft, errors, onChange }: SectionProps) {
  const allSelected = draft.equipment.length === EQUIPMENT.length;
  return (
    <View style={styles.section}>
      <Group label={`Días disponibles · ${draft.trainingDays.length} por semana`}>
        <View style={styles.days}>
          {WEEKDAY_SHORT_LABELS.map((short, i) => {
            const day = i as Weekday;
            const on = draft.trainingDays.includes(day);
            return (
              <Pressable
                key={short + i}
                accessibilityRole="checkbox"
                accessibilityLabel={WEEKDAY_LABELS[i]}
                accessibilityState={{ checked: on }}
                onPress={() => {
                  haptics.tap();
                  onChange({ trainingDays: toggleIn(draft.trainingDays, day) });
                }}
                style={[styles.day, on && styles.dayOn]}
              >
                <AppText variant="bodyStrong" style={{ color: on ? colors.onAccent : colors.text }}>
                  {short}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <FieldError message={errors.trainingDays} />
      </Group>
      <Group label="Equipamiento disponible">
        <View style={styles.wrap}>
          <Chip
            label={allSelected ? 'Quitar todo' : 'Gimnasio completo'}
            onPress={() => onChange({ equipment: allSelected ? [] : [...EQUIPMENT] })}
          />
          {EQUIPMENT.map((eq) => (
            <Chip
              key={eq}
              label={EQUIPMENT_LABELS[eq]}
              selected={draft.equipment.includes(eq)}
              onPress={() => onChange({ equipment: toggleIn(draft.equipment, eq) })}
            />
          ))}
        </View>
        <FieldError message={errors.equipment} />
      </Group>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.xl },
  group: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
  divider: { width: 1, height: 24, backgroundColor: colors.border, marginHorizontal: spacing.xs },
  days: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  day: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: colors.accent },
});
