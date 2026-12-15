import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ImagePlus, Trash2, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Chip, IconButton, OptionCard, Screen, TextField } from '@/components/ui';
import { EQUIPMENT_LABELS, EXERCISE_TYPE_LABELS, MUSCLE_LABELS } from '@/constants/labels';
import {
  draftFromExercise,
  EMPTY_EXERCISE_DRAFT,
  exerciseDraftToInput,
  NAME_MAX,
  validateExerciseDraft,
  type ExerciseDraft,
  type ExerciseDraftErrors,
} from '@/features/exercises/form';
import { createCustomExercise, getExercise, updateCustomExercise } from '@/repositories/exercises';
import { haptics } from '@/services/haptics';
import {
  deleteAppImage,
  importImage,
  pickImageFromLibrary,
  resolveAppImage,
} from '@/services/images';
import { useExerciseLibrary } from '@/stores/exercises';
import { colors, radius, spacing } from '@/theme';
import { EQUIPMENT, EXERCISE_TYPES, MUSCLE_GROUPS } from '@/types/domain';
import { toggleIn } from '@/utils/array';

export default function EditExerciseScreen() {
  const params = useLocalSearchParams<{ id?: string; name?: string; fromPicker?: string }>();
  const editingId = params.id || null;
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const reloadLibrary = useExerciseLibrary((s) => s.load);

  const [draft, setDraft] = useState<ExerciseDraft | null>(
    editingId ? null : { ...EMPTY_EXERCISE_DRAFT, name: params.name ?? '' },
  );
  const [errors, setErrors] = useState<ExerciseDraftErrors>({});
  const [saving, setSaving] = useState(false);

  // Image bookkeeping: delete files picked during this session unless they end up saved.
  const originalImage = useRef<string | null>(null);
  const pickedImages = useRef<string[]>([]);
  const savedImage = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (!editingId) return;
    getExercise(db, editingId).then((ex) => {
      if (!ex || !ex.isCustom) {
        Alert.alert('No disponible', 'Solo se pueden editar ejercicios propios.');
        router.back();
        return;
      }
      originalImage.current = ex.imageUri;
      setDraft(draftFromExercise(ex));
    });
  }, [db, editingId]);

  useEffect(
    () => () => {
      const keep = savedImage.current === undefined ? originalImage.current : savedImage.current;
      for (const path of pickedImages.current) if (path !== keep) deleteAppImage(path);
    },
    [],
  );

  if (!draft) {
    return (
      <Screen title="Editar ejercicio">
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  const onChange = (patch: Partial<ExerciseDraft>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    setErrors((e) => {
      const next = { ...e };
      for (const key of Object.keys(patch)) delete next[key as keyof ExerciseDraft];
      return next;
    });
  };

  const pickImage = async () => {
    try {
      const uri = await pickImageFromLibrary([4, 3]);
      if (!uri) return;
      const path = await importImage(uri, 'exercise-images');
      pickedImages.current.push(path);
      onChange({ imageUri: path });
    } catch (e) {
      Alert.alert('No se pudo añadir la imagen', e instanceof Error ? e.message : String(e));
    }
  };

  const save = async () => {
    const found = validateExerciseDraft(draft);
    if (Object.keys(found).length > 0) {
      haptics.warning();
      setErrors(found);
      return;
    }
    setSaving(true);
    try {
      const input = exerciseDraftToInput(draft);
      let id = editingId;
      if (id) await updateCustomExercise(db, id, input);
      else id = await createCustomExercise(db, input);

      savedImage.current = input.imageUri;
      if (originalImage.current && originalImage.current !== input.imageUri) {
        deleteAppImage(originalImage.current);
      }
      await reloadLibrary(db, true);
      haptics.success();
      // From the picker, go back so the new exercise can be selected right away.
      if (editingId || params.fromPicker) router.back();
      else router.replace(`/exercises/${id}`);
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <Screen
        title={editingId ? 'Editar ejercicio' : 'Nuevo ejercicio'}
        headerRight={
          <IconButton icon={X} label="Cerrar sin guardar" onPress={() => router.back()} />
        }
      >
        <TextField
          label="Nombre"
          placeholder="Ej. Remo Pendlay"
          value={draft.name}
          onChangeText={(name) => onChange({ name })}
          error={errors.name}
          maxLength={NAME_MAX}
          autoCapitalize="sentences"
        />
        <TextField
          label="Nombre alternativo (opcional)"
          placeholder="Ej. Pendlay Row"
          value={draft.altName}
          onChangeText={(altName) => onChange({ altName })}
          maxLength={NAME_MAX}
        />

        <Field label="Músculo principal" error={errors.primaryMuscle}>
          {MUSCLE_GROUPS.map((m) => (
            <Chip
              key={m}
              label={MUSCLE_LABELS[m]}
              selected={draft.primaryMuscle === m}
              onPress={() =>
                onChange({
                  primaryMuscle: m,
                  secondaryMuscles: draft.secondaryMuscles.filter((s) => s !== m),
                })
              }
            />
          ))}
        </Field>

        <Field label="Músculos secundarios (opcional)">
          {MUSCLE_GROUPS.filter((m) => m !== draft.primaryMuscle).map((m) => (
            <Chip
              key={m}
              label={MUSCLE_LABELS[m]}
              selected={draft.secondaryMuscles.includes(m)}
              onPress={() => onChange({ secondaryMuscles: toggleIn(draft.secondaryMuscles, m) })}
            />
          ))}
        </Field>

        <Field label="Equipamiento" error={errors.equipment}>
          {EQUIPMENT.map((eq) => (
            <Chip
              key={eq}
              label={EQUIPMENT_LABELS[eq]}
              selected={draft.equipment === eq}
              onPress={() => onChange({ equipment: eq })}
            />
          ))}
        </Field>

        <View style={styles.group}>
          <AppText variant="label" color="textMuted">
            Tipo de ejercicio
          </AppText>
          {EXERCISE_TYPES.map((t) => (
            <OptionCard
              key={t}
              label={EXERCISE_TYPE_LABELS[t]}
              description={
                t === 'compound' ? 'Implica varias articulaciones' : 'Implica una articulación'
              }
              selected={draft.exerciseType === t}
              onPress={() => onChange({ exerciseType: t })}
            />
          ))}
          {errors.exerciseType ? (
            <AppText variant="caption" color="danger">
              {errors.exerciseType}
            </AppText>
          ) : null}
        </View>

        <View style={styles.group}>
          <AppText variant="label" color="textMuted">
            Imagen (opcional)
          </AppText>
          {draft.imageUri ? (
            <View style={styles.imageWrap}>
              <Image
                source={{ uri: resolveAppImage(draft.imageUri) }}
                style={styles.image}
                contentFit="cover"
              />
              <View style={styles.imageActions}>
                <Button label="Cambiar" variant="secondary" icon={ImagePlus} onPress={pickImage} />
                <Button
                  label="Quitar"
                  variant="danger"
                  icon={Trash2}
                  onPress={() => onChange({ imageUri: null })}
                />
              </View>
            </View>
          ) : (
            <Button
              label="Añadir imagen"
              variant="secondary"
              icon={ImagePlus}
              onPress={pickImage}
            />
          )}
        </View>

        <TextField
          label="Descripción (opcional)"
          value={draft.description}
          onChangeText={(description) => onChange({ description })}
          multiline
          maxLength={500}
        />
        <TextField
          label="Instrucciones (una por línea)"
          value={draft.instructions}
          onChangeText={(instructions) => onChange({ instructions })}
          multiline
          maxLength={1500}
        />
        <TextField
          label="Consejos técnicos (uno por línea)"
          value={draft.tips}
          onChangeText={(tips) => onChange({ tips })}
          multiline
          maxLength={1000}
        />
        <TextField
          label="Errores frecuentes (uno por línea)"
          value={draft.commonMistakes}
          onChangeText={(commonMistakes) => onChange({ commonMistakes })}
          multiline
          maxLength={1000}
        />
      </Screen>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Button
          label={editingId ? 'Guardar cambios' : 'Crear ejercicio'}
          size="lg"
          fullWidth
          loading={saving}
          onPress={save}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.group}>
      <AppText variant="label" color="textMuted">
        {label}
      </AppText>
      <View style={styles.chips}>{children}</View>
      {error ? (
        <AppText variant="caption" color="danger">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  imageWrap: { gap: spacing.md },
  image: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg },
  imageActions: { flexDirection: 'row', gap: spacing.md },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
