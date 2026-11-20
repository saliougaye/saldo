/** docs/redesign.md 2.7 and the `dataviz` rules: at most six categories get a colour, the rest is «Altre». */
export const MAX_CATEGORIES = 6;

export interface Folded<T extends { key: string; value: number }> {
  /** The largest entries, largest first. Equal values keep their input order. */
  kept: T[];
  /** Everything after `max`, summed; null when nothing was folded. */
  other: { value: number; count: number; keys: string[] } | null;
}

export function foldOthers<T extends { key: string; value: number }>(
  items: readonly T[],
  max: number = MAX_CATEGORIES,
): Folded<T> {
  // `sort` is stable, so equal values keep the order they came in.
  const ranked = items.filter((entry) => entry.value > 0).sort((a, b) => b.value - a.value);
  const kept = ranked.slice(0, max);
  const rest = ranked.slice(max);
  if (rest.length === 0) return { kept, other: null };
  return {
    kept,
    other: {
      value: rest.reduce((sum, entry) => sum + entry.value, 0),
      count: rest.length,
      keys: rest.map((entry) => entry.key),
    },
  };
}
