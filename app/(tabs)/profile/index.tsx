import { useSQLiteContext } from 'expo-sqlite';
import { router } from 'expo-router';
import { Database, FlaskConical, HardDriveDownload } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';

import { AppText, Card, Chip, NavRow, Screen, SectionHeader } from '@/components/ui';
import { checkDatabaseHealth, type DatabaseHealth } from '@/database';
import { hasDemoData, removeDemoData, seedDemoData } from '@/repositories/demo';
import { syncGamification } from '@/repositories/gamification';
import { BodySummaryCard } from '@/features/body/components/BodySummaryCard';
import { LevelCard } from '@/features/gamification/components/LevelCard';
import { ProfileSummaryCard } from '@/features/profile/components/ProfileSummaryCard';
import { formatRest } from '@/features/routines/targets';
import { usePreferences } from '@/stores/preferences';
import { useProfileStore } from '@/stores/profile';
import { colors, spacing } from '@/theme';
import { LENGTH_UNITS, WEIGHT_UNITS } from '@/types/domain';

const REST_OPTIONS = [60, 90, 120, 150, 180, 240] as const;
const INCREMENT_OPTIONS = [1, 1.25, 2, 2.5, 5] as const;

export default function ProfileScreen() {
  const prefs = usePreferences();
  const profile = useProfileStore((s) => s.profile);

  return (
    <Screen title="Perfil" subtitle="Tus datos y preferencias">
      {profile ? <ProfileSummaryCard profile={profile} /> : null}
      <BodySummaryCard />
      <LevelCard />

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
          <PrefRow label="Aviso al terminar el descanso">
            <Switch
              accessibilityLabel="Aviso al terminar el descanso"
              value={prefs.restNotificationsEnabled}
              onValueChange={(v) => prefs.update({ restNotificationsEnabled: v })}
              trackColor={{ true: colors.accent, false: colors.surface3 }}
              thumbColor={colors.text}
            />
          </PrefRow>
          <PrefBlock
            label="Descanso por defecto"
            hint="Se usa en ejercicios sin descanso configurado."
          >
            {REST_OPTIONS.map((sec) => (
              <Chip
                key={sec}
                label={formatRest(sec)}
                selected={prefs.defaultRestSeconds === sec}
                onPress={() => prefs.update({ defaultRestSeconds: sec })}
              />
            ))}
          </PrefBlock>
          <PrefBlock
            label="Incremento de carga sugerido"
            hint="Para multiarticulares con barra o máquina. En aislamiento y mancuernas se sugiere la mitad (mínimo 1 kg)."
          >
            {INCREMENT_OPTIONS.map((kg) => (
              <Chip
                key={kg}
                label={`${String(kg).replace('.', ',')} kg`}
                selected={prefs.weightIncrementKg === kg}
                onPress={() => prefs.update({ weightIncrementKg: kg })}
              />
            ))}
          </PrefBlock>
        </Card>
      </View>

      <View>
        <SectionHeader title="Datos" />
        <NavRow
          icon={HardDriveDownload}
          title="Copia de seguridad"
          subtitle="Exportar o importar todos tus datos"
          onPress={() => router.push('/profile/backup')}
        />
        <View style={styles.navGap} />
        <DemoDataRow />
      </View>

      <DatabaseStatus />
    </Screen>
  );
}

function PrefBlock({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.prefBlock}>
      <AppText variant="bodyStrong">{label}</AppText>
      <View style={styles.prefChips}>{children}</View>
      {hint ? (
        <AppText variant="caption" color="textFaint">
          {hint}
        </AppText>
      ) : null}
    </View>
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

/** Loads or removes clearly-flagged sample workouts (for exploring charts). */
function DemoDataRow() {
  const db = useSQLiteContext();
  const toggle = async () => {
    const present = await hasDemoData(db);
    Alert.alert(
      present ? 'Eliminar datos de demostración' : 'Cargar datos de demostración',
      present
        ? 'Se borrarán los entrenamientos «Demo ·». Tus datos reales no se tocan.'
        : 'Se añadirán 24 entrenamientos de ejemplo (8 semanas) marcados como «Demo ·» para explorar las gráficas. Aparecerá un aviso mientras existan y podrás borrarlos aquí.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: present ? 'Eliminar' : 'Cargar',
          style: present ? 'destructive' : 'default',
          onPress: async () => {
            try {
              if (present) await removeDemoData(db);
              else await seedDemoData(db);
              await syncGamification(db).catch(() => {});
            } catch (e) {
              Alert.alert('Error', e instanceof Error ? e.message : String(e));
            }
          },
        },
      ],
    );
  };
  return (
    <NavRow
      icon={FlaskConical}
      title="Datos de demostración"
      subtitle="Cargar o eliminar entrenamientos de ejemplo"
      onPress={toggle}
    />
  );
}

const styles = StyleSheet.create({
  navGap: { height: spacing.sm },
  prefs: { gap: spacing.lg },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  prefLabel: { flex: 1 },
  prefControls: { flexDirection: 'row', gap: spacing.sm },
  prefBlock: { gap: spacing.sm },
  prefChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  system: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
});
