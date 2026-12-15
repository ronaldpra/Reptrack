import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, OptionCard, Screen, TextField } from '@/components/ui';
import {
  buildEmptyRoutine,
  buildRoutineFromTemplate,
  ROUTINE_TEMPLATES,
} from '@/features/routines/templates';
import { createRoutine } from '@/repositories/routines';
import { haptics } from '@/services/haptics';
import { useExerciseLibrary } from '@/stores/exercises';
import { useProfileStore } from '@/stores/profile';
import { colors, spacing } from '@/theme';
import type { SplitType } from '@/types/models';

export default function NewRoutineScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const profile = useProfileStore((s) => s.profile);
  const loadLibrary = useExerciseLibrary((s) => s.load);

  const [split, setSplit] = useState<SplitType>('push_pull_legs');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const template = ROUTINE_TEMPLATES.find((t) => t.split === split);
  const preview = template
    ? buildRoutineFromTemplate(template, {
        goal: profile?.goal ?? null,
        experience: profile?.experience ?? null,
        trainingDays: profile?.trainingDays ?? [],
        availableExerciseIds: new Set(template.days.flatMap((d) => d.exercises.map((e) => e.id))),
      })
    : null;

  const create = async () => {
    setSaving(true);
    try {
      await loadLibrary(db);
      const available = new Set(useExerciseLibrary.getState().exercises.map((e) => e.id));
      const input = template
        ? buildRoutineFromTemplate(template, {
            name,
            goal: profile?.goal ?? null,
            experience: profile?.experience ?? null,
            trainingDays: profile?.trainingDays ?? [],
            availableExerciseIds: available,
          })
        : buildEmptyRoutine(name);
      const id = await createRoutine(db, input);
      haptics.success();
      router.replace(`/routines/${id}`);
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo crear la rutina', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <Screen title="Nueva rutina" onBack={() => router.back()}>
        <TextField
          label="Nombre (opcional)"
          placeholder={template?.name ?? 'Mi rutina'}
          value={name}
          onChangeText={setName}
          maxLength={60}
        />

        <View style={styles.group}>
          <AppText variant="label" color="textMuted">
            Punto de partida
          </AppText>
          {ROUTINE_TEMPLATES.map((t) => (
            <OptionCard
              key={t.split}
              label={t.name}
              description={t.description}
              selected={split === t.split}
              onPress={() => setSplit(t.split)}
            />
          ))}
          <OptionCard
            label="Desde cero"
            description="Una rutina vacía con un día para configurar a tu manera."
            selected={split === 'custom'}
            onPress={() => setSplit('custom')}
          />
        </View>

        {preview ? (
          <View style={styles.group}>
            <AppText variant="label" color="textMuted">
              Se crearán {preview.days.length} días
            </AppText>
            <AppText variant="body" color="textMuted">
              {preview.days.map((d) => d.name).join(' · ')}
            </AppText>
            <AppText variant="caption" color="textFaint">
              Series, repeticiones y RIR iniciales se ajustan a tu objetivo. Podrás cambiar
              cualquier ejercicio y valor después.
            </AppText>
          </View>
        ) : null}
      </Screen>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Button label="Crear rutina" size="lg" fullWidth loading={saving} onPress={create} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  group: { gap: spacing.sm },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
