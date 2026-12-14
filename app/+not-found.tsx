import { router } from 'expo-router';
import { CircleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui';
import { colors } from '@/theme';

export default function NotFoundScreen() {
  return (
    <View style={styles.container}>
      <EmptyState
        icon={CircleAlert}
        title="Pantalla no encontrada"
        message="Esta sección no existe o se ha movido."
        actionLabel="Volver al inicio"
        onAction={() => router.replace('/')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', backgroundColor: colors.bg },
});
