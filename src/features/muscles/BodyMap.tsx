import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { AppText } from '@/components/ui';
import { MUSCLE_LABELS } from '@/constants/labels';
import { colors, spacing } from '@/theme';
import type { MuscleGroup } from '@/types/domain';

/**
 * Simplified anatomical map drawn with basic shapes (original artwork, not anatomy-exact).
 * Each region is a tap target for its muscle group; color encodes weekly sets.
 */

type Shape =
  { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number } | { kind: 'path'; d: string };

type Region = { muscle: MuscleGroup; shapes: Shape[] };

const mirror = (cx: number, cy: number, rx: number, ry: number): Shape[] => [
  { kind: 'ellipse', cx, cy, rx, ry },
  { kind: 'ellipse', cx: 100 - cx, cy, rx, ry },
];

const FRONT: Region[] = [
  { muscle: 'shoulders', shapes: mirror(30, 41, 8, 7) },
  {
    muscle: 'chest',
    shapes: [
      { kind: 'path', d: 'M37 38 H49 V55 Q43 58 37 54 Z' },
      { kind: 'path', d: 'M51 38 H63 V54 Q57 58 51 55 Z' },
    ],
  },
  { muscle: 'biceps', shapes: mirror(25, 59, 5, 10) },
  { muscle: 'forearms', shapes: mirror(21, 83, 4.5, 11) },
  { muscle: 'abs', shapes: [{ kind: 'path', d: 'M41 59 H59 V90 Q50 96 41 90 Z' }] },
  { muscle: 'quads', shapes: mirror(42, 124, 7.5, 22) },
  { muscle: 'calves', shapes: mirror(42, 171, 5, 15) },
];

const BACK: Region[] = [
  { muscle: 'shoulders', shapes: mirror(30, 41, 8, 7) },
  { muscle: 'back', shapes: [{ kind: 'path', d: 'M38 35 H62 L64 52 L58 86 H42 L36 52 Z' }] },
  { muscle: 'triceps', shapes: mirror(25, 59, 5, 10) },
  { muscle: 'forearms', shapes: mirror(21, 83, 4.5, 11) },
  { muscle: 'glutes', shapes: mirror(43, 100, 8, 9) },
  { muscle: 'hamstrings', shapes: mirror(42, 129, 7, 18) },
  { muscle: 'calves', shapes: mirror(42, 170, 5.5, 16) },
];

/** Neutral body silhouette under the muscle regions. */
function Silhouette() {
  const fill = colors.surface2;
  return (
    <G>
      <Circle cx={50} cy={15} r={10} fill={fill} />
      <Rect x={45} y={24} width={10} height={8} fill={fill} />
      <Path d="M28 33 H72 Q76 34 76 42 L66 92 H34 L24 42 Q24 34 28 33 Z" fill={fill} />
      <Rect x={17} y={46} width={14} height={50} rx={7} fill={fill} />
      <Rect x={69} y={46} width={14} height={50} rx={7} fill={fill} />
      <Path d="M34 90 H66 L62 196 H52 L50 112 L48 196 H38 Z" fill={fill} />
    </G>
  );
}

export type Intensity = (muscle: MuscleGroup) => number;

type Props = {
  /** 0–1 per muscle (0 = not trained). */
  intensity: Intensity;
  selected: MuscleGroup | null;
  onSelect: (muscle: MuscleGroup) => void;
};

function Figure({
  regions,
  title,
  intensity,
  selected,
  onSelect,
}: Props & { regions: Region[]; title: string }) {
  return (
    <View style={styles.figure}>
      <Svg width="100%" height="100%" viewBox="0 0 100 200">
        <Silhouette />
        {regions.map((r) => {
          const level = intensity(r.muscle);
          const isSelected = selected === r.muscle;
          const common = {
            fill: level > 0 ? colors.accent : colors.surface3,
            fillOpacity: level > 0 ? 0.25 + level * 0.75 : 1,
            stroke: isSelected ? colors.text : colors.bg,
            strokeWidth: isSelected ? 1.6 : 0.8,
            onPress: () => onSelect(r.muscle),
          };
          return (
            <G key={r.muscle} accessibilityLabel={MUSCLE_LABELS[r.muscle]}>
              {r.shapes.map((s, i) =>
                s.kind === 'ellipse' ? (
                  <Ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} {...common} />
                ) : (
                  <Path key={i} d={s.d} {...common} />
                ),
              )}
            </G>
          );
        })}
      </Svg>
      <AppText variant="caption" color="textMuted" align="center">
        {title}
      </AppText>
    </View>
  );
}

export function BodyMap(props: Props) {
  return (
    <View style={styles.wrap} importantForAccessibility="no-hide-descendants">
      <Figure {...props} regions={FRONT} title="Frontal" />
      <Figure {...props} regions={BACK} title="Posterior" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: spacing.md },
  figure: { flex: 1, aspectRatio: 0.5, gap: spacing.xs },
});
