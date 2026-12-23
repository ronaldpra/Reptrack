import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Columns2, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Chip, DateStepper, Screen, TextField } from '@/components/ui';
import { POSE_LABELS } from '@/features/body/poses';
import {
  deleteProgressPhoto,
  getProgressPhoto,
  updateProgressPhoto,
} from '@/repositories/progressPhotos';
import { haptics } from '@/services/haptics';
import { deleteAppImage, resolveAppImage } from '@/services/images';
import { colors, radius, spacing } from '@/theme';
import { PHOTO_POSES, type PhotoPose, type ProgressPhoto } from '@/types/models';

export default function PhotoDetailScreen() {
  const { id, isNew } = useLocalSearchParams<{ id: string; isNew?: string }>();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [photo, setPhoto] = useState<ProgressPhoto | null | undefined>(undefined);
  const [date, setDate] = useState('');
  const [pose, setPose] = useState<PhotoPose>('front');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getProgressPhoto(db, id).then((p) => {
      setPhoto(p);
      if (p) {
        setDate(p.localDate);
        setPose(p.pose);
        setNotes(p.notes ?? '');
      }
    });
  }, [db, id]);

  if (photo === undefined) {
    return (
      <Screen title="Foto" onBack={() => router.back()}>
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }
  if (photo === null) {
    return (
      <Screen title="Foto" onBack={() => router.back()}>
        <AppText color="textMuted">Esta foto ya no existe.</AppText>
      </Screen>
    );
  }

  const dirty =
    date !== photo.localDate || pose !== photo.pose || notes.trim() !== (photo.notes ?? '');

  const save = async () => {
    setSaving(true);
    try {
      await updateProgressPhoto(db, photo.id, {
        localDate: date,
        pose,
        notes: notes.trim() || null,
      });
      haptics.success();
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  const remove = () =>
    Alert.alert('Eliminar foto', 'Se borrará del almacenamiento de la app. No se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          const path = await deleteProgressPhoto(db, photo.id);
          if (path) deleteAppImage(path);
          router.back();
        },
      },
    ]);

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <Screen title={isNew ? 'Nueva foto' : 'Foto de progreso'} onBack={() => router.back()}>
        <Image
          source={{ uri: resolveAppImage(photo.filePath) }}
          style={styles.image}
          contentFit="contain"
          accessibilityLabel={`Foto ${POSE_LABELS[photo.pose]}`}
        />
        <DateStepper label="Fecha" value={date} onChange={setDate} />
        <View style={styles.group}>
          <AppText variant="label" color="textMuted">
            Pose
          </AppText>
          <View style={styles.chips}>
            {PHOTO_POSES.map((p) => (
              <Chip
                key={p}
                label={POSE_LABELS[p]}
                selected={pose === p}
                onPress={() => setPose(p)}
              />
            ))}
          </View>
        </View>
        <TextField
          label="Notas (opcional)"
          value={notes}
          onChangeText={setNotes}
          multiline
          maxLength={300}
        />
        <Button
          label="Comparar con otra foto"
          icon={Columns2}
          variant="secondary"
          onPress={() =>
            router.push({ pathname: '/profile/photos/compare', params: { pose, right: photo.id } })
          }
        />
        <Button label="Eliminar foto" icon={Trash2} variant="danger" onPress={remove} />
      </Screen>
      {dirty || isNew ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
          <Button label="Guardar" size="lg" fullWidth loading={saving} onPress={save} />
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  image: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: radius.lg,
    backgroundColor: colors.surface2,
  },
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
