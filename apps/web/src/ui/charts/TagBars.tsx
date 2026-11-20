import styles from './chartsV2.module.css';

/**
 * «Per tag» (docs/redesign.md 2.7): each tag with its count and amount, and a bar as long as its share of the
 * largest. Not clickable. The numbers are in the row, so there is no tooltip.
 */
export function TagBars({
  rows,
  format,
  foot,
}: {
  /** `count`: «3 voci», formatted by the page. */
  rows: readonly { key: string; label: string; count: string; value: number }[];
  format: (minor: number) => string;
  /** «26 voci senza tag · 1318 €», formatted by the page. */
  foot: string;
}) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <div className={styles.chart}>
      <ul className={styles.rows}>
        {rows.map((row) => (
          <li key={row.key} className={styles.tagRow}>
            <span>{row.label}</span>
            <span className={styles.rowMuted}>{row.count}</span>
            <span className={styles.rowValue}>{format(row.value)}</span>
            <span className={styles.track}>
              <span className={styles.fill} style={{ width: `${(row.value / max) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.hint}>{foot}</p>
    </div>
  );
}
