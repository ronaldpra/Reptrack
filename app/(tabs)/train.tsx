import { router } from 'expo-router';
import { ClipboardList, Timer } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, EmptyState, Screen } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

export default function TrainScreen() {
  return (
    <Screen title="Entrenar" subtitle="Elige qué vas a hacer hoy">
      <Card>
        <EmptyState
          icon={ClipboardList}
          title="No tienes rutinas"
          message="Crea una rutina con sus días de entrenamiento para empezar a registrar series."
          actionLabel="Ir a Rutinas"
          onAction={() => router.navigate('/routines')}
        />
      </Card>

      <Card tone="raised" style={styles.tip}>
        <View style={styles.tipIcon}>
          <Timer size={20} color={colors.accent} />
        </View>
        <View style={styles.tipText}>
          <AppText variant="bodyStrong">Sesión en curso protegida</AppText>
          <AppText variant="body" color="textMuted">
            Cada serie se guarda al completarla. Si la app se cierra, podrás reanudar tu
            entrenamiento desde aquí.
          </AppText>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tip: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  tipIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipText: { flex: 1, gap: spacing.xxs },
});
