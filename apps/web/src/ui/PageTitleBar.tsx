// apps/web/src/ui/PageTitleBar.tsx
import type { ReactNode } from 'react';
import styles from './PageTitleBar.module.css';

/**
 * The page head of redesign v2 (mockup `.phead`): the title, the period pill, a short meta
 * («giorno 24 di 31»), and on the right the save status or the page's main button («Nuovo conto»).
 */
export function PageTitleBar({
  title,
  period,
  meta,
  trailing,
}: {
  title: string;
  period?: ReactNode;
  meta?: string;
  trailing?: ReactNode;
}) {
  return (
    <header className={styles.head}>
      <h1 className={styles.title}>{title}</h1>
      {period === undefined ? null : <div className={styles.period}>{period}</div>}
      {meta === undefined ? null : <span className={styles.meta}>{meta}</span>}
      {trailing === undefined ? null : <div className={styles.trailing}>{trailing}</div>}
    </header>
  );
}
