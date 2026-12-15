import { SkipForward } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Vibration, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { AppText } from '@/components/ui';
import { haptics } from '@/services/haptics';
import { usePreferences } from '@/stores/preferences';
import { useRestTimer } from '@/stores/restTimer';
import { colors, radius, spacing, touch } from '@/theme';
import { formatDuration } from '@/utils/dates';

/**
 * Sticky rest countdown. When it reaches zero in the foreground it vibrates and
 * hides; in the background the scheduled local notification does the job.
 */
export function RestTimerBar({ bottomInset }: { bottomInset: number }) {
  const endsAt = useRestTimer((s) => s.endsAt);
  const total = useRestTimer((s) => s.total);
  const addTime = useRestTimer((s) => s.addTime);
  const skip = useRestTimer((s) => s.skip);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt === null) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= endsAt) {
        clearInterval(id);
        if (usePreferences.getState().hapticsEnabled) Vibration.vibrate([0, 250, 120, 250]);
        haptics.success();
        skip();
      }
    }, 250);
    return () => clearInterval(id);
  }, [endsAt, skip]);

  if (endsAt === null) return null;

  const remaining = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const progress = total > 0 ? Math.min(1, remaining / total) : 0;

  return (
    <Animated.View
      entering={FadeInDown.duration(200)}
      exiting={FadeOutDown.duration(150)}
      style={[styles.bar, { paddingBottom: bottomInset + spacing.md }]}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
      <View style={styles.row}>
        <TimeButton label="−15" onPress={() => addTime(-15)} />
        <View style={styles.center}>
          <AppText variant="caption" color="textMuted">
            Descanso
          </AppText>
          <AppText variant="number" accessibilityLabel={`Descanso restante ${remaining} segundos`}>
            {formatDuration(remaining)}
          </AppText>
        </View>
        <TimeButton label="+15" onPress={() => addTime(15)} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Saltar descanso"
          onPress={() => {
            haptics.tap();
            skip();
          }}
          style={[styles.btn, styles.skip]}
        >
          <SkipForward size={20} color={colors.onAccent} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

function TimeButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label.startsWith('+') ? 'Añadir 15 segundos' : 'Quitar 15 segundos'}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={styles.btn}
    >
      <AppText variant="bodyStrong">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  track: {
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surface3,
    overflow: 'hidden',
  },
  fill: { height: 4, backgroundColor: colors.accent },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  center: { flex: 1, alignItems: 'center' },
  btn: {
    width: touch.large,
    height: touch.min,
    borderRadius: radius.md,
    backgroundColor: colors.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skip: { backgroundColor: colors.accent },
});
