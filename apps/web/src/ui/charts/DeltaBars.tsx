'use client';

import type { CSSProperties, ReactNode } from 'react';
import styles from './chartsV2.module.css';

/** A gap smaller than this (3 €, in minor units) reads as «the same as usual»: «=», no bar. */
const SAME_BELOW = 300;

export interface DeltaRow {
  key: string;
  label: string;
  /** A CSS colour for the swatch. */
  colour: string;
  /** Minor units above (positive) or below (negative) the usual, to the same day; null for a new category. */
  delta: number | null;
  usual: number | null;
  actual: number;
}

/**
 * «Rispetto al solito» (docs/redesign.md 2.7): for each category the gap to the usual so far, as a bar from a
 * centre line: right (above, `accent`) or left (below, `positive`). The numbers are in the row, so there is no
 * tooltip. A click on a row filters the page by that category.
 *
 * `noise` replaces the 3 € of «the same as usual» (Statistics passes `gapNoise` of `@saldo/core`), `total` the sum
 * of the rows (the gap of the whole period, not only of the rows shown), and `more` names the rows left out.
 */
export function DeltaBars({
  rows,
  format,
  selected,
  onSelect,
  noise = SAME_BELOW,
  total,
  more,
  strings,
}: {
  rows: readonly DeltaRow[];
  /** Signed for deltas: the page passes a formatter with a sign. */
  format: (minor: number) => string;
  selected: string | null;
  onSelect: (key: string) => void;
  noise?: number;
  total?: number;
  /** «e altre 3 categorie», at the start of the foot. */
  more?: string;
  strings: {
    title: string;
    total: (formatted: string) => ReactNode;
    isNew: string;
    same: string;
    soFar: string;
    usualSoFar: string;
    gap: string;
  };
}) {
  const deltas = rows.flatMap((row) => (row.delta === null ? [] : [row.delta]));
  const longest = Math.max(1, ...deltas.map((delta) => Math.abs(delta)));
  const sum = total ?? deltas.reduce((all, delta) => all + delta, 0);

  return (
    <div className={styles.chart}>
      <ul className={`${styles.rows} ${selected === null ? '' : styles.rowsChosen}`}>
        {rows.map((row) => {
          const isNew = row.delta === null;
          const same = row.delta !== null && Math.abs(row.delta) < noise;
          const above = row.delta !== null && row.delta > 0;
          const length = row.delta === null ? 0 : (Math.abs(row.delta) / longest) * 50;
          const text = isNew ? strings.isNew : same ? strings.same : format(row.delta ?? 0);
          const label = [
            row.label,
            `${strings.soFar} ${format(row.actual)}`,
            row.usual === null ? '' : `${strings.usualSoFar} ${format(row.usual)}`,
            `${strings.gap} ${text}`,
          ]
            .filter((part) => part !== '')
            .join(', ');
          return (
            <li key={row.key}>
              <button
                type="button"
                className={`${styles.row} ${styles.deltaRow}`}
                aria-pressed={selected === row.key}
                aria-label={label}
                onClick={() => onSelect(row.key)}
              >
                <span
                  className={styles.swatch}
                  style={{ '--series-colour': row.colour } as CSSProperties}
                />
                <span>{row.label}</span>
                <span className={styles.deltaTrack}>
                  <span className={styles.deltaCentre} />
                  {isNew || same ? null : (
                    <span
                      className={`${styles.deltaBar} ${above ? styles.deltaBarAbove : styles.deltaBarBelow}`}
                      style={{ width: `${length}%` }}
                    />
                  )}
                </span>
                <span
                  className={`${styles.rowValue} ${isNew || same ? styles.rowMuted : above ? styles.above : styles.below}`}
                >
                  {text}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className={styles.deltaTotal}>
        {more === undefined ? null : <span className={styles.deltaMore}>{more}</span>}
        <span>{strings.total(format(sum))}</span>
      </p>
    </div>
  );
}
