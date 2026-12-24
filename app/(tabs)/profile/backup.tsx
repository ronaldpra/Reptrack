import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { FileDown, FolderDown, Share2, ShieldCheck, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';

import { ActionSheet, AppText, Button, Card, Screen, SectionHeader } from '@/components/ui';
import {
  TABLE_LABELS,
  TABLE_ORDER,
  type BackupFile,
  type BackupTable,
} from '@/features/backup/format';
import { syncGamification } from '@/repositories/gamification';
import type { ImportMode, ImportReport } from '@/repositories/backup';
import {
  createBackup,
  pickBackup,
  restoreBackup,
  saveBackupToFolder,
  shareBackup,
  type ExportResult,
} from '@/services/backup';
import { haptics } from '@/services/haptics';
import { useExerciseLibrary } from '@/stores/exercises';
import { useProfileStore } from '@/stores/profile';
import { colors, spacing } from '@/theme';

const SUMMARY_TABLES: BackupTable[] = [
  'workouts',
  'workout_sets',
  'routines',
  'exercises',
  'body_measurements',
  'progress_photos',
  'personal_records',
];

function sizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export default function BackupScreen() {
  const db = useSQLiteContext();
  const refreshProfile = useProfileStore((s) => s.refresh);
  const reloadLibrary = useExerciseLibrary((s) => s.load);
  const [includePhotos, setIncludePhotos] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<ExportResult | null>(null);
  const [pending, setPending] = useState<{
    name: string;
    file: BackupFile;
    counts: Record<BackupTable, number>;
  } | null>(null);
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [destination, setDestination] = useState(false);

  const fail = (title: string) => (e: unknown) =>
    Alert.alert(title, e instanceof Error ? e.message : String(e));

  const doExport = async () => {
    setExporting(true);
    try {
      const result = await createBackup(db, includePhotos);
      setLastExport(result);
      setDestination(true);
    } catch (e) {
      fail('No se pudo crear la copia')(e);
    } finally {
      setExporting(false);
    }
  };

  const doPick = async () => {
    setReport(null);
    try {
      const picked = await pickBackup();
      if (!picked) return;
      if (!picked.validation.ok) {
        haptics.warning();
        Alert.alert('Copia no válida', picked.validation.errors.slice(0, 5).join('\n'));
        return;
      }
      setPending({
        name: picked.name,
        file: picked.validation.file,
        counts: picked.validation.counts,
      });
    } catch (e) {
      fail('No se pudo leer el archivo')(e);
    }
  };

  const runImport = async (mode: ImportMode) => {
    if (!pending) return;
    setImporting(true);
    try {
      const r = await restoreBackup(db, pending.file, mode);
      await syncGamification(db).catch(() => {});
      await Promise.all([refreshProfile(db), reloadLibrary(db, true)]);
      haptics.success();
      setReport(r);
      setPending(null);
    } catch (e) {
      fail('Importación cancelada')(
        new Error(
          `${e instanceof Error ? e.message : String(e)}\n\nNo se ha cambiado ningún dato.`,
        ),
      );
    } finally {
      setImporting(false);
    }
  };

  const confirmImport = (mode: ImportMode) => {
    if (mode === 'merge') {
      runImport('merge');
      return;
    }
    Alert.alert(
      'Reemplazar todos los datos',
      'Se borrarán tus entrenamientos, rutinas, medidas, fotos y perfil actuales y se sustituirán por los de la copia. Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Reemplazar', style: 'destructive', onPress: () => runImport('replace') },
      ],
    );
  };

  return (
    <Screen
      title="Copia de seguridad"
      subtitle="Tus datos, en un archivo"
      onBack={() => router.back()}
    >
      <Card tone="raised" style={styles.info}>
        <ShieldCheck size={20} color={colors.accent} />
        <AppText variant="caption" color="textMuted" style={styles.flex}>
          La app no usa servidores: todos tus datos están solo en este teléfono. Guarda una copia de
          vez en cuando para no perderlos si cambias o pierdes el móvil.
        </AppText>
      </Card>

      <View>
        <SectionHeader title="Exportar" />
        <Card style={styles.card}>
          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">Incluir fotos de progreso</AppText>
              <AppText variant="caption" color="textMuted">
                El archivo será más grande, pero se podrá restaurar completo en otro teléfono.
              </AppText>
            </View>
            <Switch
              accessibilityLabel="Incluir fotos de progreso"
              value={includePhotos}
              onValueChange={setIncludePhotos}
              trackColor={{ true: colors.accent, false: colors.surface3 }}
              thumbColor={colors.text}
            />
          </View>
          <Button
            label="Crear copia"
            icon={FileDown}
            size="lg"
            loading={exporting}
            onPress={doExport}
          />
          {lastExport ? (
            <AppText variant="caption" color="textMuted">
              Última copia: {lastExport.fileName} · {sizeLabel(lastExport.bytes)}
            </AppText>
          ) : null}
          <AppText variant="caption" color="textFaint">
            Incluye perfil, ejercicios propios, rutinas, entrenamientos terminados, medidas, fotos y
            récords. Rangos y logros se recalculan al importar. Incluye una suma de verificación
            SHA-256 para detectar archivos dañados.
          </AppText>
        </Card>
      </View>

      <View>
        <SectionHeader title="Importar" />
        <Card style={styles.card}>
          <Button
            label="Elegir archivo de copia"
            icon={Upload}
            variant="secondary"
            onPress={doPick}
          />

          {pending ? (
            <View style={styles.pending}>
              <AppText variant="bodyStrong">{pending.name}</AppText>
              <AppText variant="caption" color="textMuted">
                Copia válida del {pending.file.exportedAt.slice(0, 10)}:
              </AppText>
              {SUMMARY_TABLES.map((t) => (
                <View key={t} style={styles.countRow}>
                  <AppText variant="caption" color="textMuted">
                    {TABLE_LABELS[t]}
                  </AppText>
                  <AppText variant="label">{pending.counts[t]}</AppText>
                </View>
              ))}
              <Button
                label="Fusionar con mis datos"
                loading={importing}
                onPress={() => confirmImport('merge')}
              />
              <AppText variant="caption" color="textFaint">
                Fusionar añade lo que no tienes y conserva lo actual: no crea duplicados aunque
                importes la misma copia varias veces.
              </AppText>
              <Button
                label="Reemplazar todos mis datos"
                variant="danger"
                disabled={importing}
                onPress={() => confirmImport('replace')}
              />
              <Button label="Cancelar" variant="ghost" onPress={() => setPending(null)} />
            </View>
          ) : null}

          {report ? (
            <View style={styles.pending}>
              <AppText variant="bodyStrong" color="accent">
                Importación completada
              </AppText>
              {TABLE_ORDER.filter(
                (t) => (report.inserted[t] ?? 0) + (report.skipped[t] ?? 0) > 0,
              ).map((t) => (
                <View key={t} style={styles.countRow}>
                  <AppText variant="caption" color="textMuted">
                    {TABLE_LABELS[t]}
                  </AppText>
                  <AppText variant="caption">
                    +{report.inserted[t] ?? 0}
                    {(report.skipped[t] ?? 0) > 0 ? ` · ${report.skipped[t]} ya existían` : ''}
                  </AppText>
                </View>
              ))}
              {report.photosMissing > 0 ? (
                <AppText variant="caption" color="warning">
                  {report.photosMissing} fotos no venían incluidas en la copia: se importaron sus
                  datos, pero no la imagen.
                </AppText>
              ) : null}
            </View>
          ) : null}
        </Card>
      </View>

      <ActionSheet
        visible={destination}
        title={lastExport ? `${lastExport.fileName} · ${sizeLabel(lastExport.bytes)}` : undefined}
        onClose={() => setDestination(false)}
        options={
          lastExport
            ? [
                {
                  label: 'Guardar en una carpeta del teléfono',
                  icon: FolderDown,
                  onPress: () =>
                    saveBackupToFolder(lastExport)
                      .then(() => {
                        haptics.success();
                        Alert.alert(
                          'Copia guardada',
                          'El archivo se ha guardado en la carpeta elegida.',
                        );
                      })
                      .catch(fail('No se pudo guardar')),
                },
                {
                  label: 'Compartir o enviar…',
                  icon: Share2,
                  onPress: () => shareBackup(lastExport).catch(fail('No se pudo compartir')),
                },
              ]
            : []
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  card: { gap: spacing.md },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: spacing.xxs },
  pending: { gap: spacing.sm },
  countRow: { flexDirection: 'row', justifyContent: 'space-between' },
});
