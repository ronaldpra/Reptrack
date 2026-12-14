import { Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Dumbbell } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { checkDatabaseHealth, type DatabaseHealth } from '@/database';

/**
 * Temporary environment check screen.
 * Will be replaced by the real home screen in the UI phase.
 */
export default function SetupCheckScreen() {
  const db = useSQLiteContext();
  const [health, setHealth] = useState<DatabaseHealth | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkDatabaseHealth(db)
      .then((result) => {
        console.log('[RepTrack] SQLite OK', JSON.stringify(result));
        setHealth(result);
      })
      .catch((e: unknown) => {
        const message = e instanceof Error ? e.message : String(e);
        console.error('[RepTrack] SQLite FAILED', message);
        setError(message);
      });
  }, [db]);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'RepTrack' }} />
      <Animated.View entering={FadeIn.duration(600)} style={styles.center}>
        <Svg width={96} height={96} viewBox="0 0 96 96">
          <Circle cx={48} cy={48} r={44} stroke="#208AEF" strokeWidth={4} fill="none" />
        </Svg>
        <View style={styles.icon}>
          <Dumbbell size={40} color="#208AEF" />
        </View>
      </Animated.View>
      <Text style={styles.title}>RepTrack</Text>
      <Text style={styles.line}>
        {error
          ? `SQLite: error — ${error}`
          : health
            ? `SQLite ${health.sqliteVersion} · schema v${health.schemaVersion} · ${health.journalMode} · FK ${health.foreignKeys ? 'on' : 'off'}`
            : 'SQLite: comprobando…'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 16 },
  center: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
  icon: { position: 'absolute' },
  title: { fontSize: 24, fontWeight: '700' },
  line: { fontSize: 14, textAlign: 'center' },
});
