import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

export type HBarItem = { key: string; label: string; value: number; valueLabel: string };

type Props = {
  items: readonly HBarItem[];
  onPress?: (item: HBarItem) => void;
  selectedKey?: string | null;
};

/**
 * Ranked horizontal bars with labels and values always visible (comparison between
 * categories: identity lives in the label, so one color is enough).
 */
export function HBarList({ items, onPress, selectedKey }: Props) {
  const max = Math.max(0, ...items.map((i) => i.value));
  return (
    <View style={styles.list}>
      {items.map((item) => {
        const pct = max > 0 ? item.value / max : 0;
        const dim = selectedKey !== undefined && selectedKey !== null && selectedKey !== item.key;
        return (
          <Pressable
            key={item.key}
            accessibilityRole={onPress ? 'button' : 'text'}
            accessibilityLabel={`${item.label}: ${item.valueLabel}`}
            disabled={!onPress}
            onPress={() => onPress?.(item)}
            style={styles.row}
          >
            <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.label}>
              {item.label}
            </AppText>
            <View style={styles.track}>
              {item.value > 0 ? (
                <View
                  style={[
                    styles.bar,
                    { width: `${Math.max(2, pct * 100)}%`, opacity: dim ? 0.4 : 1 },
                  ]}
                />
              ) : null}
            </View>
            <AppText variant="label" style={styles.value}>
              {item.valueLabel}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 28 },
  label: { width: 96 },
  track: { flex: 1, height: 14, justifyContent: 'center' },
  bar: {
    height: 12,
    backgroundColor: colors.accent,
    borderTopRightRadius: radius.sm / 2,
    borderBottomRightRadius: radius.sm / 2,
  },
  value: { width: 56, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
