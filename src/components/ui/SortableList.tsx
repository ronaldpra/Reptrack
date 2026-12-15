import { GripVertical } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptics } from '@/services/haptics';
import { colors, radius } from '@/theme';

type Positions = Record<string, number>;

const SPRING = { damping: 22, stiffness: 260, mass: 0.7 } as const;

export type SortableListProps<T extends { id: string }> = {
  data: readonly T[];
  /** Every row has this exact height; required for drag math. */
  itemHeight: number;
  renderItem: (item: T, index: number) => ReactNode;
  onReorder: (orderedIds: string[]) => void;
  /** Spoken name of an item, used by the move up/down accessibility actions. */
  itemLabel: (item: T) => string;
};

function toPositions(ids: readonly string[]): Positions {
  const p: Positions = {};
  ids.forEach((id, i) => (p[id] = i));
  return p;
}

/**
 * Vertical list reordered by dragging the grip handle of each row.
 * Fixed-height rows; intended for short lists (routine days, exercises of a day).
 * Screen-reader users get "move up / move down" actions on the handle instead of dragging.
 */
export function SortableList<T extends { id: string }>({
  data,
  itemHeight,
  renderItem,
  onReorder,
  itemLabel,
}: SortableListProps<T>) {
  const ids = data.map((d) => d.id);
  const idsKey = ids.join('|');
  const positions = useSharedValue<Positions>(toPositions(ids));

  useEffect(() => {
    positions.set(toPositions(idsKey ? idsKey.split('|') : []));
  }, [idsKey, positions]);

  const commit = () => {
    const p = positions.get();
    const ordered = Object.keys(p).sort((a, b) => (p[a] ?? 0) - (p[b] ?? 0));
    if (ordered.join('|') !== idsKey) {
      haptics.impact();
      onReorder(ordered);
    }
  };

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    const next = [...ids];
    const [moved] = next.splice(index, 1);
    if (moved === undefined) return;
    next.splice(target, 0, moved);
    onReorder(next);
  };

  return (
    <View style={{ height: data.length * itemHeight }}>
      {data.map((item, index) => (
        <SortableRow
          key={item.id}
          id={item.id}
          count={data.length}
          itemHeight={itemHeight}
          positions={positions}
          onDrop={commit}
          label={itemLabel(item)}
          onMove={(delta) => move(index, delta)}
        >
          {renderItem(item, index)}
        </SortableRow>
      ))}
    </View>
  );
}

type RowProps = {
  id: string;
  count: number;
  itemHeight: number;
  positions: SharedValue<Positions>;
  onDrop: () => void;
  onMove: (delta: number) => void;
  label: string;
  children: ReactNode;
};

function SortableRow({
  id,
  count,
  itemHeight,
  positions,
  onDrop,
  onMove,
  label,
  children,
}: RowProps) {
  const top = useSharedValue((positions.get()[id] ?? 0) * itemHeight);
  const startTop = useSharedValue(0);
  const active = useSharedValue(false);

  // Follow position changes made by other rows (or by a data refresh) when not dragging.
  useAnimatedReaction(
    () => positions.get()[id] ?? 0,
    (current, previous) => {
      if (current !== previous && !active.get()) {
        top.set(withSpring(current * itemHeight, SPRING));
      }
    },
  );

  const pan = usePanGesture({
    onActivate: () => {
      'worklet';
      active.set(true);
      startTop.set(top.get());
      scheduleOnRN(haptics.tap);
    },
    onUpdate: (e) => {
      'worklet';
      const maxTop = (count - 1) * itemHeight;
      const y = Math.min(Math.max(startTop.get() + e.translationY, 0), maxTop);
      top.set(y);

      const target = Math.round(y / itemHeight);
      const current = positions.get();
      const from = current[id] ?? 0;
      if (target === from) return;
      const next: Positions = {};
      for (const key of Object.keys(current)) {
        const p = current[key] ?? 0;
        next[key] = key === id ? target : p === target ? from : p;
      }
      positions.set(next);
    },
    onDeactivate: () => {
      'worklet';
      active.set(false);
      top.set(withSpring((positions.get()[id] ?? 0) * itemHeight, SPRING));
      scheduleOnRN(onDrop);
    },
  });

  const style = useAnimatedStyle(() => ({
    top: top.get(),
    zIndex: active.get() ? 10 : 0,
    transform: [{ scale: withSpring(active.get() ? 1.02 : 1, SPRING) }],
    shadowOpacity: active.get() ? 0.4 : 0,
    elevation: active.get() ? 8 : 0,
  }));

  return (
    <Animated.View style={[styles.row, { height: itemHeight }, style]}>
      <View style={styles.content}>{children}</View>
      <GestureDetector gesture={pan}>
        <View
          style={styles.handle}
          accessible
          accessibilityLabel={`Reordenar ${label}`}
          accessibilityHint="Arrastra para mover"
          accessibilityActions={[
            { name: 'moveUp', label: 'Mover arriba' },
            { name: 'moveDown', label: 'Mover abajo' },
          ]}
          onAccessibilityAction={(e) => onMove(e.nativeEvent.actionName === 'moveUp' ? -1 : 1)}
        >
          <GripVertical size={22} color={colors.textFaint} />
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'stretch',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    borderRadius: radius.lg,
  },
  content: { flex: 1 },
  handle: { width: 48, alignItems: 'center', justifyContent: 'center' },
});
