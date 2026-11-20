// apps/web/src/ui/charts/ChartLegend.tsx
import type { CSSProperties, ReactNode } from 'react';
import styles from './chartsV2.module.css';

export interface LegendItem {
  key: string;
  label: string;
  colour: string;
  /** A different mark than the square swatch: the income tick, the dashed usual line, the forecast box. */
  mark?: ReactNode;
}

/** The legend of a chart with two or more series (`dataviz`): a swatch and the name, in text tokens. */
export function ChartLegend({ items }: { items: readonly LegendItem[] }) {
  return (
    <ul className={styles.legend} aria-hidden="true">
      {items.map((item) => (
        <li key={item.key} className={styles.legendItem}>
          {item.mark ?? (
            <span
              className={styles.swatch}
              style={{ '--series-colour': item.colour } as CSSProperties}
            />
          )}
          {item.label}
        </li>
      ))}
    </ul>
  );
}
