'use client';

import { donutArcs } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { ChartTooltip, hitProps, useChartHover } from './ChartTooltip';
import styles from './chartsV2.module.css';

const SIZE = 160;

export interface DonutItem {
  key: string;
  label: string;
  value: number;
  /** A CSS colour: `var(--category-N)`, or `var(--color-segment-other)` for «Altre». */
  colour: string;
  /** «+7 €» under the label on the phone. */
  note?: string;
}

/**
 * «Dove sono andati» (docs/redesign.md 2.7): a donut of the categories with 2 px gaps, and under it the list that
 * is its legend and its table. A click on a slice or a row filters the page by that category.
 */
export function DonutChart({
  items,
  total,
  format,
  selected,
  onSelect,
  strings,
}: {
  items: readonly DonutItem[];
  total: number;
  format: (minor: number) => string;
  selected: string | null;
  onSelect: (key: string) => void;
  /** `centre`: «uscite». */
  strings: { title: string; centre: string };
}) {
  const arcs = donutArcs(items, { cx: SIZE / 2, cy: SIZE / 2, outer: 64, inner: 42, gap: 2 });
  const { active, bind } = useChartHover();
  const share = (value: number) => (total > 0 ? Math.round((value / total) * 100) : 0);
  const activeItem = items.find((item) => item.key === active?.key);

  return (
    <div className={styles.chart}>
      <div className={styles.donut}>
        <svg className={styles.svg} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <title>{strings.title}</title>
          {arcs.map((arc) => {
            const item = items.find((entry) => entry.key === arc.key);
            if (item === undefined) return null;
            return (
              <path
                key={arc.key}
                className={styles.mark}
                d={arc.path}
                fillRule="evenodd"
                fill={item.colour}
                opacity={selected === null || selected === arc.key ? 1 : 0.35}
                {...hitProps(
                  bind({ key: arc.key, x: arc.anchor.x, y: arc.anchor.y }),
                  `${item.label} ${format(item.value)}`,
                  () => onSelect(arc.key),
                )}
              />
            );
          })}
          <text className={styles.donutTotal} x={SIZE / 2} y={SIZE / 2 + 2} textAnchor="middle">
            {format(total)}
          </text>
          <text className={styles.donutCentre} x={SIZE / 2} y={SIZE / 2 + 18} textAnchor="middle">
            {strings.centre}
          </text>
        </svg>
        <ChartTooltip
          target={active}
          width={SIZE}
          height={SIZE}
          title={activeItem?.label ?? ''}
          rows={
            activeItem === undefined
              ? []
              : [
                  {
                    label: `${share(activeItem.value)}%`,
                    value: format(activeItem.value),
                    colour: activeItem.colour,
                  },
                ]
          }
        />
      </div>
      <ul className={styles.rows}>
        {items.map((item) => (
          <li key={item.key}>
            <button
              type="button"
              className={styles.row}
              aria-pressed={selected === item.key}
              onClick={() => onSelect(item.key)}
            >
              <span
                className={styles.swatch}
                style={{ '--series-colour': item.colour } as CSSProperties}
              />
              <span className={styles.rowLabel}>
                {item.label}
                {item.note === undefined ? null : (
                  <span className={styles.rowNote}>{item.note}</span>
                )}
              </span>
              <span className={styles.rowMuted}>{share(item.value)}%</span>
              <span className={styles.rowValue}>{format(item.value)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
