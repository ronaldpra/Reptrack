import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Info, Trash2, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Chip, IconButton, Screen, Stepper, TextField } from '@/components/ui';
import { formatRest, validateTargets, type TargetErrors } from '@/features/routines/targets';
import {
  getRoutineExercise,
  removeRoutineExercise,
  updateRoutineExercise,
  type ExerciseTargets,
  type RoutineExerciseDetail,
} from '@/repositories/routines';
import { haptics } from '@/services/haptics';
import { colors, spacing } from '@/theme';

export default function RoutineExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [source, setSource] = useState<RoutineExerciseDetail | null>(null);
  const [targets, setTargets] = useState<ExerciseTargets | null>(null);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<TargetErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getRoutineExercise(db, id).then((re) => {
      if (!re) return router.back();
      setSource(re);
      setTargets({
        targetSets: re.targetSets,
        repMin: re.repMin,
        repMax: re.repMax,
        restSeconds: re.restSeconds,
        targetRir: re.targetRir,
      });
      setNotes(re.notes ?? '');
    });
  }, [db, id]);

  if (!source || !targets) {
    return (
      <Screen title="Ejercicio">
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  const set = (patch: Partial<ExerciseTargets>) => {
    const next = { ...targets, ...patch };
    // Keep the range coherent while stepping.
    if (patch.repMin !== undefined && next.repMax < next.repMin) next.repMax = next.repMin;
    if (patch.repMax !== undefined && next.repMin > next.repMax) next.repMin = next.repMax;
    setTargets(next);
    setErrors({});
  };

  const save = async () => {
    const found = validateTargets(targets);
    if (Object.keys(found).length > 0) {
      haptics.warning();
      setErrors(found);
      return;
    }
    setSaving(true);
    try {
      await updateRoutineExercise(db, id, { ...targets, notes: notes.trim() || null });
      haptics.success();
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  const remove = () =>
    Alert.alert('Quitar ejercicio', `¿Quitar «${source.exerciseName}» de este día?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Quitar',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeRoutineExercise(db, id);
            router.back();
          } catch (e) {
            Alert.alert('No se pudo quitar', e instanceof Error ? e.message : String(e));
          }
        },
      },
    ]);

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <Screen
        title={source.exerciseName}
        subtitle="Configuración en la rutina"
        headerRight={
          <IconButton icon={X} label="Cerrar sin guardar" onPress={() => router.back()} />
        }
      >
        <Stepper
          label="Series"
          value={targets.targetSets}
          min={1}
          max={20}
          onChange={(targetSets) => set({ targetSets })}
          error={errors.targetSets}
        />
        <View style={styles.pair}>
          <Stepper
            label="Reps mínimas"
            value={targets.repMin}
            min={1}
            max={100}
            onChange={(repMin) => set({ repMin })}
            error={errors.repMin}
          />
          <Stepper
            label="Reps máximas"
            value={targets.repMax}
            min={1}
            max={100}
            onChange={(repMax) => set({ repMax })}
            error={errors.repMax}
          />
        </View>
        <Stepper
          label="Descanso"
          value={targets.restSeconds}
          min={0}
          max={600}
          step={15}
          format={formatRest}
          onChange={(restSeconds) => set({ restSeconds })}
          error={errors.restSeconds}
        />

        <View style={styles.group}>
          <View style={styles.rirHeader}>
            <AppText variant="label" color="textMuted">
              RIR objetivo
            </AppText>
            <Chip
              label={targets.targetRir === null ? 'Activar' : 'Sin RIR'}
              onPress={() => set({ targetRir: targets.targetRir === null ? 2 : null })}
            />
          </View>
          {targets.targetRir !== null ? (
            <Stepper
              label="Repeticiones en reserva"
              value={targets.targetRir}
              min={0}
              max={5}
              onChange={(targetRir) => set({ targetRir })}
              error={errors.targetRir}
            />
          ) : null}
          <View style={styles.hint}>
            <Info size={14} color={colors.textFaint} />
            <AppText variant="caption" color="textFaint" style={styles.flex}>
              RIR = repeticiones que podrías haber hecho antes del fallo. La recomendación de
              progresión compara tus series con este rango y RIR.
            </AppText>
          </View>
        </View>

        <TextField
          label="Notas (opcional)"
          placeholder="Ej. agarre, tempo, ajuste de la máquina…"
          value={notes}
          onChangeText={setNotes}
          multiline
          maxLength={300}
        />

        <Button label="Quitar del día" icon={Trash2} variant="danger" onPress={remove} />
      </Screen>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Button label="Guardar" size="lg" fullWidth loading={saving} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  pair: { flexDirection: 'row', gap: spacing.md },
  group: { gap: spacing.sm },
  rirHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hint: { flexDirection: 'row', gap: spacing.xs, alignItems: 'flex-start' },
  flex: { flex: 1 },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
