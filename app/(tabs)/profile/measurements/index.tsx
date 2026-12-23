import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronRight, Plus, Ruler } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ChartCard, LineChart } from '@/components/charts';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  IconButton,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { MEASUREMENT_FIELDS } from '@/features/body/measurementForm';
import { OptionChips } from '@/features/stats/components/PeriodChips';
import { useFocusData } from '@/hooks/useFocusData';
import { listBodyMeasurements } from '@/repositories/bodyMeasurements';
import { usePreferences } from '@/stores/preferences';
import { colors, spacing } from '@/theme';
import type { MeasurementField } from '@/types/models';
import { fromLocalDateKey, toLocalDateKey } from '@/utils/dates';
import { cmToUnit, formatNumber, kgToUnit } from '@/utils/units';

const DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const SHORT = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

export default function MeasurementsScreen() {
  const db = useSQLiteContext();
  const weightUnit = usePreferences((s) => s.weightUnit);
  const lengthUnit = usePreferences((s) => s.lengthUnit);
  const [field, setField] = useState<MeasurementField>('bodyWeightKg');
  const [selected, setSelected] = useState<number | null>(null);
  const { data } = useFocusData(useCallback(() => listBodyMeasurements(db), [db]));

  const fieldDef = MEASUREMENT_FIELDS.find((f) => f.key === field) ?? MEASUREMENT_FIELDS[0]!;
  const unit = fieldDef.kind === 'weight' ? weightUnit : lengthUnit;
  const conv = (v: number) =>
    fieldDef.kind === 'weight' ? kgToUnit(v, weightUnit) : cmToUnit(v, lengthUnit);
  const fmt = (v: number) => `${formatNumber(v, 1).replace('.', ',')} ${unit}`;

  const add = () =>
    router.push({ pathname: '/profile/measurements/edit', params: { date: toLocalDateKey() } });

  if (!data) {
    return (
      <Screen title="Medidas" onBack={() => router.back()}>
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  // Chart: oldest first, only entries that have this field.
  const points = [...data]
    .reverse()
    .filter((m) => m[field] !== null)
    .map((m) => ({
      key: m.localDate,
      label: SHORT.format(fromLocalDateKey(m.localDate)).replace('.', ''),
      value: conv(m[field] as number),
      x: fromLocalDateKey(m.localDate).getTime(),
    }));
  const focus = points[selected ?? points.length - 1];
  const first = points[0];

  return (
    <Screen
      title="Medidas corporales"
      subtitle="Evolución de tu cuerpo"
      onBack={() => router.back()}
      headerRight={<IconButton icon={Plus} label="Añadir medida" variant="accent" onPress={add} />}
    >
      {data.length === 0 ? (
        <Card>
          <EmptyState
            icon={Ruler}
            title="Sin medidas todavía"
            message="Registra tu peso y tus perímetros para ver su evolución. Mide siempre en condiciones parecidas (por ejemplo, en ayunas)."
            actionLabel="Añadir medida"
            onAction={add}
          />
        </Card>
      ) : (
        <>
          <OptionChips
            options={MEASUREMENT_FIELDS.map((f) => ({ key: f.key, label: f.label }))}
            value={field}
            onChange={(f) => {
              setField(f);
              setSelected(null);
            }}
          />
          {focus ? (
            <ChartCard
              title={fieldDef.label}
              headline={fmt(focus.value)}
              headlineCaption={`${focus.label}${
                first && focus !== first
                  ? ` · ${focus.value - first.value >= 0 ? '+' : ''}${formatNumber(
                      focus.value - first.value,
                      1,
                    ).replace('.', ',')} ${unit} desde ${first.label}`
                  : ''
              }`}
              table={points.map((p) => ({ key: p.key, label: p.label, value: fmt(p.value) }))}
            >
              <LineChart
                data={points}
                onSelect={setSelected}
                accessibilityLabel={`Evolución de ${fieldDef.label}`}
              />
            </ChartCard>
          ) : (
            <Card tone="raised">
              <AppText variant="body" color="textMuted">
                Aún no has registrado {fieldDef.label.toLowerCase()}.
              </AppText>
            </Card>
          )}

          <View>
            <SectionHeader title="Registros" />
            <Card style={styles.list}>
              {data.map((m, i) => {
                const values = MEASUREMENT_FIELDS.filter((f) => m[f.key] !== null).map(
                  (f) =>
                    `${f.label} ${formatNumber(
                      f.kind === 'weight'
                        ? kgToUnit(m[f.key] as number, weightUnit)
                        : cmToUnit(m[f.key] as number, lengthUnit),
                      1,
                    ).replace('.', ',')}`,
                );
                return (
                  <Pressable
                    key={m.id}
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/profile/measurements/edit',
                        params: { date: m.localDate },
                      })
                    }
                    style={[styles.row, i > 0 && styles.divider]}
                  >
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong">
                        {DATE.format(fromLocalDateKey(m.localDate))}
                      </AppText>
                      <AppText variant="caption" color="textMuted" numberOfLines={2}>
                        {values.join(' · ')}
                      </AppText>
                    </View>
                    <ChevronRight size={18} color={colors.textFaint} />
                  </Pressable>
                );
              })}
            </Card>
            <AppText variant="caption" color="textFaint" style={styles.note}>
              Pesos en {weightUnit}, perímetros en {lengthUnit}.
            </AppText>
          </View>
          <Button label="Añadir medida" icon={Plus} variant="secondary" onPress={add} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  flex: { flex: 1, gap: spacing.xxs },
  note: { marginTop: spacing.sm },
});
