import { router } from 'expo-router';
import { BookOpen, ChevronRight, ClipboardList } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, EmptyState, Screen } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

export default function RoutinesScreen() {
  return (
    <Screen title="Rutinas" subtitle="Planifica tus días de entrenamiento">
      <Card
        onPress={() => router.push('/exercises')}
        accessibilityLabel="Abrir biblioteca de ejercicios"
        style={styles.library}
      >
        <View style={styles.icon}>
          <BookOpen size={20} color={colors.accent} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong">Biblioteca de ejercicios</AppText>
          <AppText variant="caption" color="textMuted">
            Busca, filtra y crea tus propios ejercicios
          </AppText>
        </View>
        <ChevronRight size={20} color={colors.textFaint} />
      </Card>

      <Card>
        <EmptyState
          icon={ClipboardList}
          title="Aún no tienes rutinas"
          message="Podrás crear estructuras como Push Pull Legs, Torso/Pierna o Full Body con varios días cada una."
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  library: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
});
