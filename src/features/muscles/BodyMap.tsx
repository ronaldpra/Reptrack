import { StyleSheet, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';

import { AppText } from '@/components/ui';
import { MUSCLE_LABELS } from '@/constants/labels';
import { colors, spacing } from '@/theme';
import type { MuscleGroup } from '@/types/domain';

import geometry from './bodyGeometry.json';

/**
 * Stylised anatomical map (original artwork, not anatomy-exact): front and back views.
 * Each muscle group is a tap target; fill opacity encodes weekly sets (one hue).
 * Geometry lives in bodyGeometry.json; `npm run preview:bodymap` renders it for tuning.
 */

type ShapeGroup = { single?: string[]; mirror?: string[] };
type View_ = 'front' | 'back';

/** Mirrors an absolute M/L/C/Z path across the vertical axis (x → 100 − x). */
function mirrorPath(d: string): string {
  let i = 0;
  return d.replace(/-?\d*\.?\d+/g, (n) =>
    i++ % 2 === 0 ? String(Number((100 - Number(n)).toFixed(2))) : n,
  );
}

function expand(g: ShapeGroup): string[] {
  const mirror = g.mirror ?? [];
  return [...(g.single ?? []), ...mirror, ...mirror.map(mirrorPath)];
}

// Precomputed once: geometry is static.
const SILHOUETTE = expand(geometry.silhouette);
const VIEWS: Record<View_, { muscle: MuscleGroup; paths: string[] }[]> = {
  front: Object.entries(geometry.front).map(([muscle, g]) => ({
    muscle: muscle as MuscleGroup,
    paths: expand(g),
  })),
  back: Object.entries(geometry.back).map(([muscle, g]) => ({
    muscle: muscle as MuscleGroup,
    paths: expand(g),
  })),
};

const UNTRAINED = '#2C2C31';
const OUTLINE = colors.borderStrong;

export type Intensity = (muscle: MuscleGroup) => number;

type Props = {
  /** 0–1 per muscle (0 = not trained). */
  intensity: Intensity;
  selected: MuscleGroup | null;
  onSelect: (muscle: MuscleGroup) => void;
};

function Figure({
  view,
  title,
  intensity,
  selected,
  onSelect,
}: Props & { view: View_; title: string }) {
  const id = `${view}-`;
  return (
    <View style={styles.figure}>
      <Svg width="100%" height="100%" viewBox={geometry.viewBox}>
        <Defs>
          <LinearGradient id={`${id}body`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#202024" />
            <Stop offset="1" stopColor="#18181B" />
          </LinearGradient>
          <LinearGradient id={`${id}trained`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#D4FA5C" />
            <Stop offset="1" stopColor={colors.accentPressed} />
          </LinearGradient>
        </Defs>

        {/* Outline pass then fill pass: only the outer contour stays visible. */}
        {SILHOUETTE.map((d, i) => (
          <Path key={`o${i}`} d={d} fill={OUTLINE} stroke={OUTLINE} strokeWidth={1} />
        ))}
        {SILHOUETTE.map((d, i) => (
          <Path key={`f${i}`} d={d} fill={`url(#${id}body)`} />
        ))}

        {VIEWS[view].map(({ muscle, paths }) => {
          const level = intensity(muscle);
          const isSelected = selected === muscle;
          const fill = level > 0 ? `url(#${id}trained)` : UNTRAINED;
          const fillOpacity = level > 0 ? 0.3 + level * 0.7 : 1;
          return (
            <G
              key={muscle}
              onPress={() => onSelect(muscle)}
              accessibilityLabel={MUSCLE_LABELS[muscle]}
            >
              {isSelected
                ? paths.map((d, i) => (
                    <Path
                      key={`g${i}`}
                      d={d}
                      fill="none"
                      stroke={colors.accent}
                      strokeOpacity={0.35}
                      strokeWidth={3}
                      strokeLinejoin="round"
                    />
                  ))
                : null}
              {paths.map((d, i) => (
                <Path
                  key={i}
                  d={d}
                  fill={fill}
                  fillOpacity={fillOpacity}
                  stroke={isSelected ? colors.text : colors.bg}
                  strokeWidth={isSelected ? 0.9 : 0.6}
                  strokeLinejoin="round"
                />
              ))}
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
      <Figure {...props} view="front" title="Frontal" />
      <Figure {...props} view="back" title="Posterior" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: spacing.md },
  // Matches the 100 × 214 viewBox, plus room for the caption.
  figure: { flex: 1, aspectRatio: 100 / 228, gap: spacing.xs },
});
