// apps/web/src/ui/SplitLayout.tsx
import type { ReactNode } from 'react';
import styles from './SplitLayout.module.css';

/**
 * The two-column pages of redesign v2 (docs/redesign.md 2.1), as the `Confirmed` mockups measure them:
 *
 * - `agenda` (Home): a sticky card on the left, the list on the right. Two columns down to 834 px.
 * - `figures` (Statistiche): sticky figure cards on the left. At 834 px one column; the page lays the
 *   cards in a 2 × 2 grid on top.
 * - `menu` (Profilo): the sticky menu on the left, the page on the right. Two columns down to 760 px.
 * - `listDetail` (Conti): the list on the left, the sticky detail on the right. One column at 834 px; the
 *   page then opens the detail as its own page.
 *
 * `first` is always the left column and `second` the right one. Which one is sticky depends on the kind.
 *
 * `focus` is for a page that shows one column at a time at 959 px and less: `first` hides the second column,
 * `second` hides the first one. Without it both columns stay, one under the other.
 */
export function SplitLayout({
  kind,
  first,
  second,
  focus,
}: {
  kind: 'agenda' | 'figures' | 'menu' | 'listDetail';
  first: ReactNode;
  second: ReactNode;
  focus?: 'first' | 'second';
}) {
  const focusClass =
    focus === undefined ? '' : focus === 'first' ? styles.focusFirst : styles.focusSecond;
  return (
    <div className={`${styles.split} ${styles[kind]} ${focusClass}`}>
      <div className={styles.first}>{first}</div>
      <div className={styles.second}>{second}</div>
    </div>
  );
}
