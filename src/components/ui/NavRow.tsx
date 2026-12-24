import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { Card } from './Card';

export type NavRowProps = {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  onPress: () => void;
};

/** Tappable card row leading to another screen. */
export function NavRow({ icon: Icon, title, subtitle, onPress }: NavRowProps) {
  return (
    <Card onPress={onPress} accessibilityLabel={title} style={styles.row}>
      <View style={styles.icon}>
        <Icon size={20} color={colors.accent} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <ChevronRight size={20} color={colors.textFaint} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing.xxs },
});
