import { useSQLiteContext } from 'expo-sqlite';
import { FlaskConical } from 'lucide-react-native';
import { useCallback } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { useFocusData } from '@/hooks/useFocusData';
import { hasDemoData, removeDemoData } from '@/repositories/demo';
import { syncGamification } from '@/repositories/gamification';
import { colors, radius, spacing } from '@/theme';

/** Shown wherever statistics appear while demo workouts exist. */
export function DemoBanner({ onRemoved }: { onRemoved?: () => void }) {
  const db = useSQLiteContext();
  const { data: hasDemo, reload } = useFocusData(useCallback(() => hasDemoData(db), [db]));
  if (!hasDemo) return null;

  const remove = () =>
    Alert.alert(
      'Eliminar datos de demostración',
      'Se borrarán todos los entrenamientos de demostración. Tus datos reales no se tocan.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            await removeDemoData(db);
            await syncGamification(db).catch(() => {});
            await reload();
            onRemoved?.();
          },
        },
      ],
    );

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <FlaskConical size={18} color={colors.warning} />
      <AppText variant="caption" style={styles.text}>
        Estas estadísticas incluyen datos de demostración (entrenamientos «Demo ·»).
      </AppText>
      <Button label="Eliminar" variant="secondary" onPress={remove} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.warningSoft,
  },
  text: { flex: 1, color: colors.text },
});
