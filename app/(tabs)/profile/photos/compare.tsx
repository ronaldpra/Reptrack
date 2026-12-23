import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Screen } from '@/components/ui';
import { POSE_LABELS } from '@/features/body/poses';
import { OptionChips } from '@/features/stats/components/PeriodChips';
import { useFocusData } from '@/hooks/useFocusData';
import { listProgressPhotos } from '@/repositories/progressPhotos';
import { resolveAppImage } from '@/services/images';
import { colors, radius, spacing } from '@/theme';
import { PHOTO_POSES, type PhotoPose, type ProgressPhoto } from '@/types/models';
import { daysBetween, fromLocalDateKey } from '@/utils/dates';

const DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

/** Side-by-side comparison of two photos of the same pose (older left, newer right). */
export default function ComparePhotosScreen() {
  const params = useLocalSearchParams<{ pose?: PhotoPose; right?: string }>();
  const db = useSQLiteContext();
  const [pose, setPose] = useState<PhotoPose>(params.pose ?? 'front');
  const [leftId, setLeftId] = useState<string | null>(null);
  const [rightId, setRightId] = useState<string | null>(params.right ?? null);
  const [editing, setEditing] = useState<'left' | 'right'>('left');
  const { data } = useFocusData(useCallback(() => listProgressPhotos(db), [db]));

  if (!data) {
    return (
      <Screen title="Comparar" onBack={() => router.back()}>
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  // Oldest first for the picker strip.
  const photos = data.filter((p) => p.pose === pose).reverse();
  const byId = new Map(photos.map((p) => [p.id, p]));
  const left = (leftId && byId.get(leftId)) || photos[0];
  const right = (rightId && byId.get(rightId)) || photos[photos.length - 1];
  const gap = left && right ? Math.abs(daysBetween(left.localDate, right.localDate)) : 0;

  const pick = (p: ProgressPhoto) => {
    if (editing === 'left') {
      setLeftId(p.id);
      setEditing('right');
    } else {
      setRightId(p.id);
      setEditing('left');
    }
  };

  return (
    <Screen title="Comparar fotos" onBack={() => router.back()}>
      <OptionChips
        options={PHOTO_POSES.map((p) => ({ key: p, label: POSE_LABELS[p] }))}
        value={pose}
        onChange={(p) => {
          setPose(p);
          setLeftId(null);
          setRightId(null);
        }}
      />

      {photos.length < 2 ? (
        <AppText variant="body" color="textMuted">
          Necesitas al menos dos fotos con la pose «{POSE_LABELS[pose]}» para comparar.
        </AppText>
      ) : left && right ? (
        <>
          <View style={styles.pair}>
            {[
              { side: 'left' as const, photo: left, title: 'Antes' },
              { side: 'right' as const, photo: right, title: 'Después' },
            ].map(({ side, photo, title }) => (
              <Pressable
                key={side}
                accessibilityRole="button"
                accessibilityState={{ selected: editing === side }}
                accessibilityLabel={`${title}: ${DATE.format(fromLocalDateKey(photo.localDate))}. Toca para cambiarla`}
                onPress={() => setEditing(side)}
                style={[styles.side, editing === side && styles.sideActive]}
              >
                <Image
                  source={{ uri: resolveAppImage(photo.filePath) }}
                  style={styles.image}
                  contentFit="cover"
                />
                <AppText variant="label">{title}</AppText>
                <AppText variant="caption" color="textMuted">
                  {DATE.format(fromLocalDateKey(photo.localDate))}
                </AppText>
              </Pressable>
            ))}
          </View>
          <AppText variant="bodyStrong" align="center">
            {gap === 0 ? 'Mismo día' : `${gap} ${gap === 1 ? 'día' : 'días'} de diferencia`}
          </AppText>

          <AppText variant="label" color="textMuted">
            Elige la foto de «{editing === 'left' ? 'Antes' : 'Después'}»
          </AppText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.strip}
          >
            {photos.map((p) => {
              const active = p.id === (editing === 'left' ? left.id : right.id);
              return (
                <Pressable
                  key={p.id}
                  accessibilityRole="imagebutton"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={DATE.format(fromLocalDateKey(p.localDate))}
                  onPress={() => pick(p)}
                  style={[styles.thumbWrap, active && styles.thumbActive]}
                >
                  <Image
                    source={{ uri: resolveAppImage(p.filePath) }}
                    style={styles.thumb}
                    contentFit="cover"
                  />
                  <AppText variant="caption" color="textMuted" align="center">
                    {DATE.format(fromLocalDateKey(p.localDate)).replace(/ de \d{4}$/, '')}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
          <AppText variant="caption" color="textFaint">
            La app no analiza las fotos ni calcula medidas a partir de ellas: la comparación es
            visual.
          </AppText>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: spacing.sm },
  side: {
    flex: 1,
    gap: spacing.xs,
    padding: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  sideActive: { borderColor: colors.accent },
  image: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: radius.md,
    backgroundColor: colors.surface3,
  },
  strip: { gap: spacing.sm },
  thumbWrap: {
    width: 72,
    gap: 2,
    padding: 2,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  thumbActive: { borderColor: colors.accent },
  thumb: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: radius.sm,
    backgroundColor: colors.surface3,
  },
});
