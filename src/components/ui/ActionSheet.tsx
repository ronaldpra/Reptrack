import type { LucideIcon } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptics } from '@/services/haptics';
import { colors, radius, spacing, touch } from '@/theme';

import { AppText } from './AppText';

export type ActionSheetOption = {
  label: string;
  icon?: LucideIcon;
  destructive?: boolean;
  selected?: boolean;
  onPress: () => void;
};

export type ActionSheetProps = {
  visible: boolean;
  title?: string;
  options: ActionSheetOption[];
  onClose: () => void;
};

/** Bottom sheet menu with any number of options (Android Alert is limited to 3 buttons). */
export function ActionSheet({ visible, title, options, onClose }: ActionSheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar menú">
        <Pressable
          style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}
          onPress={() => {}}
        >
          <View style={styles.grabber} />
          {title ? (
            <AppText variant="label" color="textMuted" style={styles.title} numberOfLines={2}>
              {title}
            </AppText>
          ) : null}
          {options.map((o) => {
            const Icon = o.icon;
            const color = o.destructive ? colors.danger : o.selected ? colors.accent : colors.text;
            return (
              <Pressable
                key={o.label}
                accessibilityRole="button"
                accessibilityState={o.selected ? { selected: true } : undefined}
                android_ripple={{ color: colors.surface3 }}
                style={styles.option}
                onPress={() => {
                  haptics.tap();
                  onClose();
                  o.onPress();
                }}
              >
                {Icon ? <Icon size={20} color={color} /> : null}
                <AppText variant="bodyStrong" style={{ color }}>
                  {o.label}
                </AppText>
              </Pressable>
            );
          })}
          <Pressable
            accessibilityRole="button"
            style={[styles.option, styles.cancel]}
            onPress={onClose}
          >
            <AppText variant="bodyStrong" color="textMuted">
              Cancelar
            </AppText>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.md,
  },
  title: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  option: {
    minHeight: touch.large,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  cancel: { justifyContent: 'center', marginTop: spacing.xs },
});
