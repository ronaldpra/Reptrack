import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Trash2, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, DateStepper, IconButton, Screen, TextField } from '@/components/ui';
import {
  draftFromMeasurement,
  EMPTY_MEASUREMENT,
  MEASUREMENT_FIELDS,
  resolveMeasurement,
  type MeasurementDraft,
  type MeasurementErrors,
} from '@/features/body/measurementForm';
import {
  deleteBodyMeasurement,
  getBodyMeasurementByDate,
  upsertBodyMeasurement,
} from '@/repositories/bodyMeasurements';
import { syncGamification } from '@/repositories/gamification';
import { haptics } from '@/services/haptics';
import { usePreferences } from '@/stores/preferences';
import { useProfileStore } from '@/stores/profile';
import { colors, spacing } from '@/theme';
import type { BodyMeasurement } from '@/types/models';
import { toLocalDateKey } from '@/utils/dates';

/**
 * One entry per day. Opening a date that already has an entry edits it; moving the
 * date to a day with an entry loads that entry instead (no silent overwrite).
 */
export default function MeasurementEditScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const weightUnit = usePreferences((s) => s.weightUnit);
  const lengthUnit = usePreferences((s) => s.lengthUnit);
  const units = { weight: weightUnit, length: lengthUnit };
  const refreshProfile = useProfileStore((s) => s.refresh);

  const [date, setDate] = useState(params.date ?? toLocalDateKey());
  const [existing, setExisting] = useState<BodyMeasurement | null | undefined>(undefined);
  const [draft, setDraft] = useState<MeasurementDraft>(EMPTY_MEASUREMENT);
  const [errors, setErrors] = useState<MeasurementErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    getBodyMeasurementByDate(db, date).then((m) => {
      if (!alive) return;
      setExisting(m);
      setDraft(
        m ? draftFromMeasurement(m, { weight: weightUnit, length: lengthUnit }) : EMPTY_MEASUREMENT,
      );
      setErrors({});
    });
    return () => {
      alive = false;
    };
  }, [db, date, weightUnit, lengthUnit]);

  const afterWrite = async () => {
    // Body weight feeds rank thresholds and the profile card.
    await syncGamification(db).catch(() => {});
    await refreshProfile(db);
  };

  const save = async () => {
    const r = resolveMeasurement(draft, units);
    if (!r.ok) {
      haptics.warning();
      setErrors(r.errors);
      return;
    }
    setSaving(true);
    try {
      await upsertBodyMeasurement(db, r.patch, date);
      await afterWrite();
      haptics.success();
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  const remove = () => {
    if (!existing) return;
    Alert.alert('Eliminar registro', 'Se borrarán todas las medidas de este día.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await deleteBodyMeasurement(db, existing.id);
          await afterWrite();
          router.back();
        },
      },
    ]);
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <Screen
        title={existing ? 'Editar medidas' : 'Nuevas medidas'}
        headerRight={
          <IconButton icon={X} label="Cerrar sin guardar" onPress={() => router.back()} />
        }
      >
        <DateStepper label="Fecha" value={date} onChange={setDate} />
        {existing === undefined ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <>
            {existing ? (
              <AppText variant="caption" color="textMuted">
                Ya hay medidas en este día: estás editando ese registro.
              </AppText>
            ) : null}
            <View style={styles.grid}>
              {MEASUREMENT_FIELDS.map((f) => (
                <View key={f.key} style={f.kind === 'weight' ? styles.full : styles.half}>
                  <TextField
                    label={f.label}
                    value={draft[f.key]}
                    onChangeText={(v) => {
                      setDraft((d) => ({ ...d, [f.key]: v }));
                      setErrors({});
                    }}
                    keyboardType="decimal-pad"
                    suffix={f.kind === 'weight' ? weightUnit : lengthUnit}
                    error={errors[f.key]}
                    maxLength={6}
                  />
                </View>
              ))}
            </View>
            <TextField
              label="Notas (opcional)"
              placeholder="Ej. en ayunas, tras entrenar…"
              value={draft.notes}
              onChangeText={(notes) => setDraft((d) => ({ ...d, notes }))}
              multiline
              maxLength={300}
            />
            {errors.form ? (
              <AppText variant="caption" color="danger">
                {errors.form}
              </AppText>
            ) : null}
            <AppText variant="caption" color="textFaint">
              Deja vacío lo que no midas. Brazo, muslo y gemelo: mide siempre el mismo lado.
            </AppText>
            {existing ? (
              <Button label="Eliminar registro" icon={Trash2} variant="danger" onPress={remove} />
            ) : null}
          </>
        )}
      </Screen>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Button label="Guardar" size="lg" fullWidth loading={saving} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  full: { width: '100%' },
  half: { flexBasis: '47%', flexGrow: 1 },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
