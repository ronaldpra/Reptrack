import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { colors } from '@/theme';

import { formatCompact, labelIndices, paddedDomain } from './scale';
import { useScrub } from './useScrub';

export type LinePoint = {
  key: string;
  label: string;
  value: number;
  /** Position on the x axis (e.g. epoch ms) so uneven dates are spaced honestly. */
  x: number;
};

type Props = {
  data: readonly LinePoint[];
  height?: number;
  onSelect?: (index: number | null) => void;
  accessibilityLabel: string;
};

const PAD = { top: 12, right: 10, bottom: 22, left: 40 };

/**
 * Single-series line over time. The y axis does not start at zero on purpose:
 * body weight or a 1RM changes by a few percent and a zero baseline would flatten it.
 */
export function LineChart({ data, height = 168, onSelect, accessibilityLabel }: Props) {
  const [width, setWidth] = useState(0);
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const [lo, hi] = paddedDomain(data.map((d) => d.value));
  const x0 = data[0]?.x ?? 0;
  const x1 = data[data.length - 1]?.x ?? 1;
  const span = x1 - x0 || 1;

  const px = (x: number) =>
    data.length === 1 ? PAD.left + plotW / 2 : PAD.left + ((x - x0) / span) * plotW;
  const py = (v: number) => PAD.top + plotH - ((v - lo) / (hi - lo)) * plotH;

  const { selected, handlers } = useScrub((tx) => {
    if (data.length === 0) return null;
    let best = 0;
    let bestDist = Infinity;
    data.forEach((d, i) => {
      const dist = Math.abs(px(d.x) - tx);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    onSelect?.(best);
    return best;
  });

  const path = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'}${px(d.x).toFixed(1)},${py(d.value).toFixed(1)}`)
    .join(' ');
  const showMarkers = data.length <= 24;
  const ticks = [lo + (hi - lo) * 0.15, (lo + hi) / 2, hi - (hi - lo) * 0.15];
  const labels = labelIndices(data.length, plotW, 64);
  const sel = selected !== null ? data[selected] : undefined;

  return (
    <View
      style={[styles.wrap, { height }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      {...handlers}
    >
      {width > 0 && data.length > 0 ? (
        <Svg width={width} height={height}>
          {ticks.map((t) => (
            <Line
              key={t}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={py(t)}
              y2={py(t)}
              stroke={colors.border}
              strokeWidth={StyleSheet.hairlineWidth}
            />
          ))}
          {ticks.map((t) => (
            <SvgText
              key={`l${t}`}
              x={PAD.left - 6}
              y={py(t) + 4}
              fontSize={10}
              fill={colors.textFaint}
              textAnchor="end"
            >
              {formatCompact(t)}
            </SvgText>
          ))}
          {sel ? (
            <Line
              x1={px(sel.x)}
              x2={px(sel.x)}
              y1={PAD.top}
              y2={PAD.top + plotH}
              stroke={colors.textFaint}
              strokeWidth={1}
            />
          ) : null}
          {data.length > 1 ? (
            <Path
              d={path}
              stroke={colors.accent}
              strokeWidth={2}
              fill="none"
              strokeLinejoin="round"
            />
          ) : null}
          {data.map((d, i) =>
            showMarkers || i === selected || data.length === 1 ? (
              <Circle
                key={d.key}
                cx={px(d.x)}
                cy={py(d.value)}
                r={i === selected ? 6 : 4}
                fill={colors.accent}
                // Surface ring keeps markers legible where they overlap the line.
                stroke={colors.surface}
                strokeWidth={2}
              />
            ) : null,
          )}
          {labels.map((i) => {
            const d = data[i];
            if (!d) return null;
            return (
              <SvgText
                key={`x${d.key}`}
                x={Math.min(Math.max(px(d.x), PAD.left + 16), width - PAD.right - 16)}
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
