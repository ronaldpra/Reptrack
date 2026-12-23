import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';

import { colors } from '@/theme';

import { formatCompact, labelIndices, niceMax } from './scale';
import { useScrub } from './useScrub';

export type BarDatum = { key: string; label: string; value: number };

type Props = {
  data: readonly BarDatum[];
  height?: number;
  /** Selected index is reported so the parent can show a headline. */
  onSelect?: (index: number | null) => void;
  accessibilityLabel: string;
};

const PAD = { top: 8, right: 4, bottom: 22, left: 40 };
const GAP = 2;
const RADIUS = 4;

/** Path of a bar with rounded top corners, anchored flat on the baseline. */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(RADIUS, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

/** Single-series vertical bars (magnitude per period). Touch a bar to inspect it. */
export function BarChart({ data, height = 168, onSelect, accessibilityLabel }: Props) {
  const [width, setWidth] = useState(0);
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const slot = data.length > 0 ? plotW / data.length : 0;
  const barW = Math.max(2, slot - GAP);

  const { selected, handlers } = useScrub((x) => {
    if (data.length === 0) return null;
    const i = Math.floor((x - PAD.left) / slot);
    const clamped = Math.min(data.length - 1, Math.max(0, i));
    onSelect?.(clamped);
    return clamped;
  });

  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const labels = labelIndices(data.length, plotW);

  return (
    <View
      style={[styles.wrap, { height }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      {...handlers}
    >
      {width > 0 ? (
        <Svg width={width} height={height}>
          {ticks.map((t) => (
            <Line
              key={t}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(t)}
              y2={y(t)}
              stroke={colors.border}
              strokeWidth={t === 0 ? 1 : StyleSheet.hairlineWidth}
            />
          ))}
          {ticks.map((t) => (
            <SvgText
              key={`l${t}`}
              x={PAD.left - 6}
              y={y(t) + 4}
              fontSize={10}
              fill={colors.textFaint}
              textAnchor="end"
            >
              {formatCompact(t)}
            </SvgText>
          ))}
          {data.map((d, i) => {
            if (d.value <= 0) return null;
            const h = (d.value / max) * plotH;
            const dim = selected !== null && selected !== i;
            return (
              <Path
                key={d.key}
                d={barPath(PAD.left + i * slot + GAP / 2, y(d.value), barW, h)}
                fill={colors.accent}
                opacity={dim ? 0.4 : 1}
              />
            );
          })}
          {labels.map((i) => {
            const d = data[i];
            if (!d) return null;
            return (
              <SvgText
                key={`x${d.key}`}
                x={PAD.left + i * slot + slot / 2}
                y={height - 6}
                fontSize={10}
                fill={selected === i ? colors.text : colors.textFaint}
                textAnchor="middle"
              >
                {d.label}
              </SvgText>
            );
          })}
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%' },
});
