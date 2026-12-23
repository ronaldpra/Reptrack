import { Table2 } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Card } from '@/components/ui';
import { colors, spacing } from '@/theme';

export type TableRow = { key: string; label: string; value: string };

type Props = {
  title: string;
  /** Headline: the selected item, or the latest when nothing is selected. */
  headline: string;
  headlineCaption: string;
  children: ReactNode;
  /** Every chart offers a table so values never depend on reading the plot. */
  table: TableRow[];
  /** Controls placed under the title (e.g. metric chips). */
  controls?: ReactNode;
  footnote?: string;
};

export function ChartCard({
  title,
  headline,
  headlineCaption,
  children,
  table,
  controls,
  footnote,
}: Props) {
  const [showTable, setShowTable] = useState(false);
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <AppText variant="heading" style={styles.flex}>
          {title}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: showTable }}
          accessibilityLabel={showTable ? 'Ver gráfico' : 'Ver como tabla'}
          hitSlop={10}
          onPress={() => setShowTable((v) => !v)}
          style={styles.tableToggle}
        >
          <Table2 size={16} color={showTable ? colors.accent : colors.textMuted} />
          <AppText variant="caption" color={showTable ? 'accent' : 'textMuted'}>
            Tabla
          </AppText>
        </Pressable>
      </View>
      {controls}
      <View>
        <AppText variant="number" accessibilityLiveRegion="polite">
          {headline}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {headlineCaption}
        </AppText>
      </View>
      {showTable ? (
        <View style={styles.table}>
          {[...table].reverse().map((r) => (
            <View key={r.key} style={styles.row}>
              <AppText variant="body" color="textMuted">
                {r.label}
              </AppText>
              <AppText variant="bodyStrong">{r.value}</AppText>
            </View>
          ))}
        </View>
      ) : (
        children
      )}
      {footnote ? (
        <AppText variant="caption" color="textFaint">
          {footnote}
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  tableToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  table: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});
