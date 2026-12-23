/** Small numeric helpers shared by the SVG charts. */

/** Rounds a max value up to a "nice" axis end (1, 2, 2.5, 5 × 10^n). */
export function niceMax(value: number): number {
  if (value <= 0) return 1;
  const exp = Math.floor(Math.log10(value));
  const base = 10 ** exp;
  for (const m of [1, 2, 2.5, 5, 10]) {
    if (value <= m * base) return m * base;
  }
  return 10 * base;
}

/** Padded [min, max] domain for a line chart (does not force zero). */
export function paddedDomain(values: readonly number[]): [number, number] {
  if (values.length === 0) return [0, 1];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) {
    const pad = Math.max(1, Math.abs(min) * 0.05);
    return [min - pad, max + pad];
  }
  const pad = (max - min) * 0.15;
  return [min - pad, max + pad];
}

/** 12500 → "12,5 k", 950 → "950", 1.25 → "1,3". Spanish decimal comma. */
export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  const fmt = (n: number, d: number) => Number(n.toFixed(d)).toString().replace('.', ',');
  if (abs >= 1_000_000) return `${fmt(value / 1_000_000, 1)} M`;
  if (abs >= 10_000) return `${fmt(value / 1000, 0)} k`;
  if (abs >= 1000) return `${fmt(value / 1000, 1)} k`;
  if (abs >= 100) return fmt(value, 0);
  return fmt(value, 1);
}

/** Indices of x labels to show so they never collide (~1 label per `minGap` px). */
export function labelIndices(count: number, width: number, minGap = 52): number[] {
  if (count === 0) return [];
  const maxLabels = Math.max(2, Math.floor(width / minGap));
  const step = Math.max(1, Math.ceil(count / maxLabels));
  const idx: number[] = [];
  // Anchor on the last item (most recent) and walk back.
  for (let i = count - 1; i >= 0; i -= step) idx.push(i);
  return idx.reverse();
}
