// apps/web/app/(app)/stats/StatsCard.tsx
import { type ReactNode, useId } from 'react';
import styles from './stats.module.css';

/**
 * A card of the right column (mockup `.card` with `.ch`): a title, then on the same line a short meta, the
 * controls and the key figure. The title names the card (a region).
 */
export function StatsCard({
  title,
  meta,
  lead,
  aside,
  children,
}: {
  title: string;
  /** «a oggi», «clicca per filtrare»: muted, after the title. */
  meta?: string;
  /** A control right after the title («Uscite / Restano» of «Periodi», mockup `periodsCard`). */
  lead?: ReactNode;
  /** At the right end of the head: a figure, a segmented control, a button. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section className={styles.card} aria-labelledby={titleId}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle} id={titleId}>
          {title}
        </h2>
        {meta === undefined ? null : <span className={styles.cardMeta}>{meta}</span>}
        {lead}
        {aside === undefined ? null : <div className={styles.cardAside}>{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** A card while its query loads: the head's place and a block of the chart's height. */
export function CardSkeleton({ height }: { height: number }) {
  return (
    <div className={styles.card} aria-hidden="true">
      <div className={styles.cardHead}>
        <span className={styles.sk} style={{ height: 16, width: 140 }} />
      </div>
      <div className={styles.cardBody}>
        <span className={styles.sk} style={{ height }} />
      </div>
    </div>
  );
}

/** The dashed box of a chart that has nothing to draw yet (mockup `.ghost-c`). */
export function GhostChart({ children }: { children: ReactNode }) {
  return <p className={styles.ghost}>{children}</p>;
}
