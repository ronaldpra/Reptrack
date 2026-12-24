import { Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppText, Button } from '@/components/ui';
import { DATABASE_NAME, initDatabase } from '@/database';
import { initNotifications } from '@/services/notifications';
import { useProfileStore } from '@/stores/profile';
import { colors, navigationTheme, spacing } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
initNotifications().catch(() => {});

/** Last-resort screen for render errors: data stays in SQLite, so retrying is safe. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.error}>
      <AppText variant="heading" align="center">
        Algo ha fallado
      </AppText>
      <AppText variant="body" color="textMuted" align="center">
        Tus datos están guardados en el teléfono. Detalle: {error.message}
      </AppText>
      <Button label="Reintentar" onPress={retry} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={navigationTheme}>
        <SQLiteProvider databaseName={DATABASE_NAME} onInit={initDatabase}>
          <AppNavigator />
          <StatusBar style="light" />
        </SQLiteProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

/** Loads the profile once the DB is migrated and routes to onboarding or the tabs. */
function AppNavigator() {
  const db = useSQLiteContext();
  const status = useProfileStore((s) => s.status);
  const hasProfile = useProfileStore((s) => s.profile !== null);
  const error = useProfileStore((s) => s.error);
  const refresh = useProfileStore((s) => s.refresh);

  useEffect(() => {
    refresh(db);
  }, [db, refresh]);

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hide();
  }, [status]);

  if (status === 'loading') return null;

  if (status === 'error') {
    return (
      <View style={styles.error}>
        <AppText variant="heading" align="center">
          No se pudieron cargar tus datos
        </AppText>
        <AppText variant="body" color="textMuted" align="center">
          {error}
        </AppText>
        <Button label="Reintentar" onPress={() => refresh(db)} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: 'fade_from_bottom',
      }}
    >
      <Stack.Protected guard={hasProfile}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="exercises" />
        <Stack.Screen name="workout" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!hasProfile}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  error: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.bg,
  },
});
