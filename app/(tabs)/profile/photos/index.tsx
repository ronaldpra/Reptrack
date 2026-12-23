import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Camera, Columns2, ImagePlus, Images } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import {
  ActionSheet,
  AppText,
  Button,
  Card,
  EmptyState,
  IconButton,
  Screen,
} from '@/components/ui';
import { PHOTO_ASPECT, POSE_LABELS } from '@/features/body/poses';
import { OptionChips } from '@/features/stats/components/PeriodChips';
import { useFocusData } from '@/hooks/useFocusData';
import { addProgressPhoto, listProgressPhotos } from '@/repositories/progressPhotos';
import {
  deleteAppImage,
  importImage,
  pickImageFromLibrary,
  resolveAppImage,
  takePhotoWithCamera,
} from '@/services/images';
import { colors, radius, spacing } from '@/theme';
import { PHOTO_POSES, type PhotoPose, type ProgressPhoto } from '@/types/models';
import { fromLocalDateKey, toLocalDateKey } from '@/utils/dates';

type Filter = 'all' | PhotoPose;
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Todas' },
  ...PHOTO_POSES.map((p) => ({ key: p, label: POSE_LABELS[p] })),
];
const DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

export default function PhotosScreen() {
  const db = useSQLiteContext();
  const [filter, setFilter] = useState<Filter>('all');
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data } = useFocusData(useCallback(() => listProgressPhotos(db), [db]));

  const add = async (source: 'camera' | 'library') => {
    setBusy(true);
    let stored: string | null = null;
    try {
      const uri =
        source === 'camera'
          ? await takePhotoWithCamera(PHOTO_ASPECT)
          : await pickImageFromLibrary(PHOTO_ASPECT);
      if (!uri) return;
      stored = await importImage(uri, 'progress-photos');
      const id = await addProgressPhoto(db, {
        localDate: toLocalDateKey(),
        filePath: stored,
        pose: filter === 'all' ? 'front' : filter,
        notes: null,
      });
      stored = null;
      router.push({ pathname: '/profile/photos/[id]', params: { id, isNew: '1' } });
    } catch (e) {
      if (stored) deleteAppImage(stored);
      Alert.alert('No se pudo añadir la foto', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return (
      <Screen title="Fotos de progreso" onBack={() => router.back()}>
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  const visible = filter === 'all' ? data : data.filter((p) => p.pose === filter);
  const byDate = new Map<string, ProgressPhoto[]>();
  for (const p of visible) {
    const list = byDate.get(p.localDate) ?? [];
    list.push(p);
    byDate.set(p.localDate, list);
  }

  return (
    <Screen
      title="Fotos de progreso"
      subtitle={`${data.length} ${data.length === 1 ? 'foto' : 'fotos'} · solo en este dispositivo`}
      onBack={() => router.back()}
      headerRight={
        <IconButton
          icon={ImagePlus}
          label="Añadir foto"
          variant="accent"
          onPress={() => setSheet(true)}
        />
      }
    >
      {data.length === 0 ? (
        <Card>
          <EmptyState
            icon={Images}
            title="Sin fotos todavía"
            message="Haz fotos con la misma luz, distancia y pose para comparar tu evolución. Se guardan solo en tu teléfono."
            actionLabel="Añadir foto"
            onAction={() => setSheet(true)}
          />
        </Card>
      ) : (
        <>
          <OptionChips options={FILTERS} value={filter} onChange={setFilter} />
          {data.length >= 2 ? (
            <Button
              label="Comparar fotos"
              icon={Columns2}
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: '/profile/photos/compare',
                  params: { pose: filter === 'all' ? 'front' : filter },
                })
              }
            />
          ) : null}
          {visible.length === 0 ? (
            <AppText variant="body" color="textMuted">
              No hay fotos con esta pose.
            </AppText>
          ) : (
            [...byDate.entries()].map(([date, photos]) => (
              <View key={date} style={styles.group}>
                <AppText variant="label" color="textMuted">
                  {DATE.format(fromLocalDateKey(date))}
                </AppText>
                <View style={styles.grid}>
                  {photos.map((p) => (
                    <Pressable
                      key={p.id}
                      accessibilityRole="imagebutton"
                      accessibilityLabel={`Foto ${POSE_LABELS[p.pose]} del ${DATE.format(fromLocalDateKey(p.localDate))}`}
                      onPress={() =>
                        router.push({ pathname: '/profile/photos/[id]', params: { id: p.id } })
                      }
                      style={styles.cell}
                    >
                      <Image
                        source={{ uri: resolveAppImage(p.filePath) }}
                        style={styles.thumb}
                        contentFit="cover"
                        transition={120}
                      />
                      <View style={styles.poseTag}>
                        <AppText variant="caption">{POSE_LABELS[p.pose]}</AppText>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))
          )}
        </>
      )}

      {busy ? <ActivityIndicator color={colors.accent} /> : null}

      <ActionSheet
        visible={sheet}
        title="Añadir foto de progreso"
        onClose={() => setSheet(false)}
        options={[
          { label: 'Hacer foto', icon: Camera, onPress: () => add('camera') },
          { label: 'Elegir de la galería', icon: Images, onPress: () => add('library') },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: { width: '31.5%', aspectRatio: 3 / 4 },
  thumb: {
    width: '100%',
    height: '100%',
    borderRadius: radius.md,
    backgroundColor: colors.surface3,
  },
  poseTag: {
    position: 'absolute',
    left: spacing.xs,
    bottom: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.overlay,
  },
});
