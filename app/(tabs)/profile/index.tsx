import { useSQLiteContext } from 'expo-sqlite';
import { Database } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { AppText, Card, Chip, Screen, SectionHeader } from '@/components/ui';
import { checkDatabaseHealth, type DatabaseHealth } from '@/database';
import { ProfileSummaryCard } from '@/features/profile/components/ProfileSummaryCard';
import { usePreferences } from '@/stores/preferences';
import { useProfileStore } from '@/stores/profile';
import { colors, spacing } from '@/theme';
import { LENGTH_UNITS, WEIGHT_UNITS } from '@/types/domain';

export default function ProfileScreen() {
  const prefs = usePreferences();
  const profile = useProfileStore((s) => s.profile);

  return (
    <Screen title="Perfil" subtitle="Tus datos y preferencias">
      {profile ? <ProfileSummaryCard profile={profile} /> : null}

      <View>
        <SectionHeader title="Preferencias" />
        <Card style={styles.prefs}>
          <PrefRow label="Unidad de peso">
            {WEIGHT_UNITS.map((u) => (
              <Chip
                key={u}
                label={u}
                selected={prefs.weightUnit === u}
                onPress={() => prefs.update({ weightUnit: u })}
              />
            ))}
          </PrefRow>
          <PrefRow label="Unidad de medidas">
            {LENGTH_UNITS.map((u) => (
              <Chip
                key={u}
                label={u}
                selected={prefs.lengthUnit === u}
                onPress={() => prefs.update({ lengthUnit: u })}
              />
            ))}
          </PrefRow>
          <PrefRow label="Vibración">
            <Switch
              accessibilityLabel="Vibración"
              value={prefs.hapticsEnabled}
              onValueChange={(v) => prefs.update({ hapticsEnabled: v })}
              trackColor={{ true: colors.accent, false: colors.surface3 }}
              thumbColor={colors.text}
            />
          </PrefRow>
          <PrefRow label="Pantalla encendida al entrenar">
            <Switch
              accessibilityLabel="Pantalla encendida al entrenar"
              value={prefs.keepScreenAwake}
              onValueChange={(v) => prefs.update({ keepScreenAwake: v })}
              trackColor={{ true: colors.accent, false: colors.surface3 }}
              thumbColor={colors.text}
            />
          </PrefRow>
        </Card>
      </View>

      <DatabaseStatus />
    </Screen>
  );
}

function PrefRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.prefRow}>
      <AppText variant="bodyStrong" style={styles.prefLabel}>
        {label}
      </AppText>
      <View style={styles.prefControls}>{children}</View>
    </View>
  );
}

function DatabaseStatus() {
  const db = useSQLiteContext();
  const [health, setHealth] = useState<DatabaseHealth | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkDatabaseHealth(db)
      .then(setHealth)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [db]);

  return (
    <View>
      <SectionHeader title="Sistema" />
      <Card tone="raised" style={styles.system}>
        <Database size={18} color={error ? colors.danger : colors.textMuted} />
        <AppText variant="caption" color={error ? 'danger' : 'textMuted'} style={styles.flex}>
          {error
            ? `Base de datos con error: ${error}`
            : health
              ? `SQLite ${health.sqliteVersion} · esquema v${health.schemaVersion} · datos solo en este dispositivo`
              : 'Comprobando base de datos…'}
        </AppText>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  prefs: { gap: spacing.lg },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  prefLabel: { flex: 1 },
  prefControls: { flexDirection: 'row', gap: spacing.sm },
  system: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
});
