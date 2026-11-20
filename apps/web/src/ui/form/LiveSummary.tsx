// apps/web/src/ui/form/LiveSummary.tsx
import type { ReactNode } from 'react';
import styles from './form.module.css';

/**
 * The live box at the bottom of a form (mockup `.live`): «Totale spendibile: <b>1863,46 €</b> →
 * <b>2363,46 €</b>», or the monthly amount of a goal. The caller builds the text; `<b>` marks the figures.
 * It is a polite live region: the new figure is read when it changes.
 */
export function LiveSummary({ children }: { children: ReactNode }) {
  return (
    <output className={styles.live} aria-live="polite">
      {children}
    </output>
  );
}
