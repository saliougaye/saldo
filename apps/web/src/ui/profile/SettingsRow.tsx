import type { ReactNode } from 'react';
import styles from './profile.module.css';

/**
 * One row of a card (mockup `.prow`): its title with a hint under it, then the value and the control at the
 * end. Below 760 px the value and the control go under the title.
 */
export function SettingsRow({
  title,
  hint,
  value,
  children,
}: {
  title: ReactNode;
  /** The muted line under the title: what the row does. */
  hint?: ReactNode;
  /** The current value, at the end of the row before the control. */
  value?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={styles.row}>
      <div className={styles.rowText}>
        <span className={styles.rowTitle}>{title}</span>
        {hint === undefined ? null : <span className={styles.rowHint}>{hint}</span>}
      </div>
      {value === undefined ? null : <span className={styles.rowValue}>{value}</span>}
      {children === undefined ? null : <div className={styles.rowControl}>{children}</div>}
    </div>
  );
}
