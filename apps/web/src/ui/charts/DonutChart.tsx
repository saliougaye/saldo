'use client';

import { sharePercent } from '@saldo/core';
import { donutArcs } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { ChartTooltip, useChartHover } from './ChartTooltip';
import styles from './chartsV2.module.css';

const SIZE = 160;
/** The ring's radii, as a share of the size (64 and 42 at 160 px). */
const OUTER = 0.4;
const INNER = 0.2625;

export interface DonutItem {
  key: string;
  label: string;
  value: number;
  /** A CSS colour: `var(--category-N)`, or `var(--color-segment-other)` for «Altre». */
  colour: string;
  /** «+7 €» under the label on the phone. */
  note?: string;
  /** False: the slice and the row filter nothing («Altre» is no category). */
  selectable?: boolean;
}

/**
 * «Dove sono andati» (docs/redesign.md 2.7): a donut of the categories with 2 px gaps, and under it the list that
 * is its legend and its table. A click on a slice or a row filters the page by that category. The chosen
 * category shows in the centre. `listLimit` keeps the first rows of the list (the donut keeps every slice).
 */
export function DonutChart({
  items,
  total,
  format,
  selected,
  onSelect,
  size = SIZE,
  listLimit,
  strings,
}: {
  items: readonly DonutItem[];
  total: number;
  format: (minor: number) => string;
  selected: string | null;
  onSelect: (key: string) => void;
  /** The ring's width and height, in px. */
  size?: number;
  listLimit?: number;
  /** `centre`: «uscite». */
  strings: { title: string; centre: string };
}) {
  const arcs = donutArcs(items, {
    cx: size / 2,
    cy: size / 2,
    outer: size * OUTER,
    inner: size * INNER,
    gap: 2,
  });
  const { active, bind } = useChartHover();
  const share = (value: number) => sharePercent(value, total);
  const activeItem = items.find((item) => item.key === active?.key);
  const chosen = items.find((item) => item.key === selected);
  const rows = listLimit === undefined ? items : items.slice(0, listLimit);

  return (
    <div className={styles.chart}>
      <div className={styles.donut} style={{ width: size }}>
        <svg className={styles.svg} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <title>{strings.title}</title>
          {arcs.map((arc) => {
            const item = items.find((entry) => entry.key === arc.key);
            if (item === undefined) return null;
            // The list under the ring holds the buttons (one tab stop each, with the numbers); a slice is the
            // same choice for the pointer, so it stays out of the tab order and of the a11y tree.
            const handlers = bind({ key: arc.key, x: arc.anchor.x, y: arc.anchor.y });
            return (
              // biome-ignore lint/a11y/noStaticElementInteractions: a pointer shortcut; the list row is the button.
              <path
                key={arc.key}
                className={styles.mark}
                d={arc.path}
                fillRule="evenodd"
                fill={item.colour}
                opacity={selected === null || selected === arc.key ? 1 : 0.35}
                onPointerEnter={handlers.onPointerEnter}
                onPointerLeave={handlers.onPointerLeave}
                onClick={item.selectable === false ? undefined : () => onSelect(arc.key)}
              />
            );
          })}
          <text className={styles.donutTotal} x={size / 2} y={size / 2 + 2} textAnchor="middle">
            {format(chosen?.value ?? total)}
          </text>
          <text className={styles.donutCentre} x={size / 2} y={size / 2 + 18} textAnchor="middle">
            {chosen?.label ?? strings.centre}
          </text>
        </svg>
        <ChartTooltip
          target={active}
          width={size}
          height={size}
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
      <ul className={`${styles.rows} ${selected === null ? '' : styles.rowsChosen}`}>
        {rows.map((item) => {
          const content = (
            <>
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
            </>
          );
          return (
            <li key={item.key}>
              {item.selectable === false ? (
                <div className={`${styles.row} ${styles.rowStatic}`}>{content}</div>
              ) : (
                <button
                  type="button"
                  className={styles.row}
                  aria-pressed={selected === item.key}
                  aria-label={`${item.label}, ${format(item.value)}`}
                  onClick={() => onSelect(item.key)}
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
