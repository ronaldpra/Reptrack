import { router } from 'expo-router';
import {
  CalendarCheck,
  Clock,
  Dumbbell,
  Flame,
  History,
  Trophy,
  Weight,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  EmptyState,
  Screen,
  SectionHeader,
  StatTile,
} from '@/components/ui';
import { useProfileStore } from '@/stores/profile';
import { formatLongDate, greetingFor } from '@/utils/dates';

export default function HomeScreen() {
  const now = new Date();
  const name = useProfileStore((s) => s.profile?.name);

  return (
    <Screen
      subtitle={formatLongDate(now)}
      title={name ? `${greetingFor(now)}, ${name}` : greetingFor(now)}
    >
      <Card tone="accent" style={styles.hero}>
        <View style={styles.heroText}>
          <AppText variant="label" color="accent">
            ENTRENAMIENTO DE HOY
          </AppText>
          <AppText variant="heading">Sin rutina programada</AppText>
          <AppText variant="body" color="textMuted">
            Crea una rutina y asígnale días para ver aquí tu sesión de hoy.
          </AppText>
        </View>
        <Button
          label="Crear rutina"
          icon={Dumbbell}
          size="lg"
          fullWidth
          onPress={() => router.navigate('/routines')}
        />
      </Card>

      <View>
        <SectionHeader title="Esta semana" />
        <View style={styles.grid}>
          <View style={styles.row}>
            <StatTile label="Entrenamientos" value="0" icon={CalendarCheck} />
            <StatTile label="Tiempo" value="0" unit="min" icon={Clock} />
          </View>
          <View style={styles.row}>
            <StatTile label="Volumen" value="0" unit="kg" icon={Weight} />
            <StatTile label="Racha" value="0" unit="días" icon={Flame} />
          </View>
        </View>
      </View>

      <View>
        <SectionHeader title="Últimos entrenamientos" />
        <Card>
          <EmptyState
            compact
            icon={History}
            title="Aún no hay entrenamientos"
            message="Cuando completes tu primera sesión aparecerá aquí."
          />
        </Card>
      </View>

      <View>
        <SectionHeader title="Récords recientes" />
        <Card>
          <EmptyState
            compact
            icon={Trophy}
            title="Sin récords todavía"
            message="Tus mejores marcas por ejercicio se registran automáticamente."
          />
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 16 },
  heroText: { gap: 4 },
  grid: { gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
});
