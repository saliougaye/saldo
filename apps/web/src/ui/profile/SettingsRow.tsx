import type { ReactNode } from 'react';
import styles from './profile.module.css';

/** One row of a card: its title, its value under it, and the control at the end. */
export function SettingsRow({
  title,
  value,
  children,
}: {
  title: ReactNode;
  value?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={styles.row}>
      <div className={styles.rowText}>
        <span className={styles.rowTitle}>{title}</span>
        {value === undefined ? null : <span className={styles.rowValue}>{value}</span>}
      </div>
      {children === undefined ? null : <div className={styles.rowControl}>{children}</div>}
    </div>
  );
}
