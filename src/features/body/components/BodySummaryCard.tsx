import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Camera, ChevronRight, Ruler } from 'lucide-react-native';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Card, SectionHeader } from '@/components/ui';
import { useFocusData } from '@/hooks/useFocusData';
import { listBodyMeasurements } from '@/repositories/bodyMeasurements';
import { listProgressPhotos } from '@/repositories/progressPhotos';
import { resolveAppImage } from '@/services/images';
import { usePreferences } from '@/stores/preferences';
import { colors, radius, spacing } from '@/theme';
import { addDays, fromLocalDateKey, toLocalDateKey } from '@/utils/dates';
import { formatNumber, kgToUnit } from '@/utils/units';

const DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

/** Body evolution entry point: latest weigh-in, 30-day change, latest photos. */
export function BodySummaryCard() {
  const db = useSQLiteContext();
  const unit = usePreferences((s) => s.weightUnit);
  const { data } = useFocusData(
    useCallback(async () => {
      const [measurements, photos] = await Promise.all([
        listBodyMeasurements(db),
        listProgressPhotos(db),
      ]);
      return { measurements, photos };
    }, [db]),
  );
  if (!data) return null;

  const weights = data.measurements.filter((m) => m.bodyWeightKg !== null);
  const latest = weights[0];
  const monthAgo = toLocalDateKey(addDays(new Date(), -30));
  const reference = weights.find((m) => m.localDate <= monthAgo);
  const diff =
    latest && reference
      ? (latest.bodyWeightKg as number) - (reference.bodyWeightKg as number)
      : null;
  const w = (kg: number) => formatNumber(kgToUnit(kg, unit), 1).replace('.', ',');

  return (
    <View>
      <SectionHeader title="Evolución corporal" />
      <Card style={styles.card}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/profile/measurements')}
          style={styles.row}
        >
          <Ruler size={20} color={colors.accent} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">Peso y medidas</AppText>
            <AppText variant="caption" color="textMuted">
              {latest
                ? `${w(latest.bodyWeightKg as number)} ${unit} el ${DATE.format(fromLocalDateKey(latest.localDate))}${
                    diff !== null ? ` · ${diff >= 0 ? '+' : ''}${w(diff)} ${unit} en 30 días` : ''
                  }`
                : data.measurements.length > 0
                  ? `${data.measurements.length} registros`
                  : 'Registra tu peso y perímetros'}
            </AppText>
          </View>
          <ChevronRight size={18} color={colors.textFaint} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/profile/photos')}
          style={[styles.row, styles.divider]}
        >
          <Camera size={20} color={colors.accent} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">Fotos de progreso</AppText>
            <AppText variant="caption" color="textMuted">
              {data.photos.length > 0
                ? `${data.photos.length} ${data.photos.length === 1 ? 'foto' : 'fotos'}`
                : 'Compara tu evolución visual por fechas'}
            </AppText>
          </View>
          <View style={styles.thumbs}>
            {data.photos.slice(0, 3).map((p) => (
              <Image
                key={p.id}
                source={{ uri: resolveAppImage(p.filePath) }}
                style={styles.thumb}
                contentFit="cover"
              />
            ))}
          </View>
          <ChevronRight size={18} color={colors.textFaint} />
        </Pressable>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  flex: { flex: 1, gap: spacing.xxs },
  thumbs: { flexDirection: 'row', gap: 4 },
  thumb: { width: 28, height: 37, borderRadius: radius.sm, backgroundColor: colors.surface3 },
});
