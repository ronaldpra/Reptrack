/** Minimal shape needed to reason about order and superset grouping. */
export type LayoutItem = { id: string; supersetGroup: string | null };

export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item === undefined) return [...list];
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item);
  return next;
}

/** Reorders `list` to follow `orderedIds`; unknown ids are ignored, missing ones appended. */
export function applyOrder<T extends { id: string }>(
  list: readonly T[],
  orderedIds: string[],
): T[] {
  const byId = new Map(list.map((i) => [i.id, i]));
  const ordered = orderedIds.map((id) => byId.get(id)).filter((i): i is T => i !== undefined);
  const seen = new Set(orderedIds);
  return [...ordered, ...list.filter((i) => !seen.has(i.id))];
}

/**
 * Makes grouping consistent after any edit:
 * - a group must be a contiguous run (a member moved away leaves the group),
 * - single-member groups are dissolved,
 * - groups are relabelled A, B, C… in order of appearance.
 */
export function normalizeSupersets<T extends LayoutItem>(items: readonly T[]): T[] {
  // 1. Split non-contiguous runs: each run of equal non-null group gets its own key.
  const runKeys: (number | null)[] = [];
  let run = -1;
  items.forEach((item, i) => {
    if (item.supersetGroup === null) {
      runKeys.push(null);
      return;
    }
    const prev = items[i - 1];
    if (!prev || prev.supersetGroup !== item.supersetGroup) run++;
    runKeys.push(run);
  });

  // 2. Count members per run and relabel runs with ≥ 2 members.
  const counts = new Map<number, number>();
  for (const k of runKeys) if (k !== null) counts.set(k, (counts.get(k) ?? 0) + 1);
  const labels = new Map<number, string>();
  for (const k of runKeys) {
    if (k !== null && (counts.get(k) ?? 0) >= 2 && !labels.has(k)) {
      labels.set(k, String.fromCharCode(65 + labels.size));
    }
  }

  return items.map((item, i) => {
    const k = runKeys[i];
    const label = k === null || k === undefined ? null : (labels.get(k) ?? null);
    return label === item.supersetGroup ? item : { ...item, supersetGroup: label };
  });
}

/** Links item `index` with the next one, or unlinks them if already linked. */
export function toggleSupersetWithNext<T extends LayoutItem>(
  items: readonly T[],
  index: number,
): T[] {
  const current = items[index];
  const next = items[index + 1];
  if (!current || !next) return [...items];

  const linked = current.supersetGroup !== null && current.supersetGroup === next.supersetGroup;
  if (linked) {
    // Split the group between index and index + 1: the tail gets a fresh temporary key.
    const tailKey = `split-${current.supersetGroup}`;
    const result = items.map((item, i) =>
      i > index && item.supersetGroup === current.supersetGroup
        ? { ...item, supersetGroup: tailKey }
        : item,
    );
    return normalizeSupersets(result);
  }

  const group = current.supersetGroup ?? next.supersetGroup ?? `new-${index}`;
  const nextGroup = next.supersetGroup;
  const result = items.map((item, i) => {
    if (i === index || i === index + 1) return { ...item, supersetGroup: group };
    // Merge the rest of next's previous group into the same superset.
    if (nextGroup !== null && i > index + 1 && item.supersetGroup === nextGroup) {
      return { ...item, supersetGroup: group };
    }
    return item;
  });
  return normalizeSupersets(result);
}

export function isLinkedWithNext(items: readonly LayoutItem[], index: number): boolean {
  const a = items[index];
  const b = items[index + 1];
  return !!a && !!b && a.supersetGroup !== null && a.supersetGroup === b.supersetGroup;
}
