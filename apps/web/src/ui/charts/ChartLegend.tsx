// apps/web/src/ui/charts/ChartLegend.tsx
import type { CSSProperties, ReactNode } from 'react';
import styles from './chartsV2.module.css';

export interface LegendItem {
  key: string;
  label: string;
  colour: string;
  /** A different mark than the square swatch: the income tick, the dashed usual line, the forecast box. */
  mark?: ReactNode;
  /** With `onToggle`: whether this item is the chosen one (`aria-pressed`). */
  pressed?: boolean;
  /** With `onToggle`: false keeps the item a plain label («Altre» is no category). */
  toggles?: boolean;
}

/**
 * The legend of a chart with two or more series (`dataviz`): a swatch and the name, in text tokens. With
 * `onToggle` an item is a button that toggles its series (the category filter of Statistics); without it the
 * legend repeats the chart and a screen reader skips it.
 */
export function ChartLegend({
  items,
  onToggle,
  label,
}: {
  items: readonly LegendItem[];
  onToggle?: (key: string) => void;
  /** The name of the list of buttons, with `onToggle`. */
  label?: string;
}) {
  const swatch = (item: LegendItem) =>
    item.mark ?? (
      <span
        className={styles.swatch}
        style={{ '--series-colour': item.colour } as CSSProperties}
        aria-hidden="true"
      />
    );
  if (onToggle === undefined) {
    return (
      <ul className={styles.legend} aria-hidden="true">
        {items.map((item) => (
          <li key={item.key} className={styles.legendItem}>
            {swatch(item)}
            {item.label}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className={styles.legend} aria-label={label}>
      {items.map((item) => (
        <li key={item.key} className={styles.legendItem}>
          {item.toggles === false ? (
            <>
              {swatch(item)}
              {item.label}
            </>
          ) : (
            <button
              type="button"
              className={styles.legendButton}
              aria-pressed={item.pressed === true}
              onClick={() => onToggle(item.key)}
            >
              {swatch(item)}
              {item.label}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
