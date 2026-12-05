import type { ReactNode, Ref } from 'react';
import styles from './profile.module.css';

/**
 * One card of a Profile page (redesign 3.6): a title, an optional lead and an action, then its rows. A card
 * without a title is the page's first card, which the page's `h1` already names: its head holds the action only.
 */
export function SettingsCard({
  title,
  lead,
  action,
  headingId,
  headingRef,
  children,
}: {
  title?: string;
  lead?: string;
  action?: ReactNode;
  /** The id of the heading, for `aria-labelledby` and for the focus on open. */
  headingId?: string;
  /** The heading, for a page that moves the focus to it. */
  headingRef?: Ref<HTMLHeadingElement>;
  children: ReactNode;
}) {
  return (
    <section className={styles.card} aria-labelledby={title === undefined ? undefined : headingId}>
      {title === undefined && action === undefined ? null : (
        <div className={styles.cardHead}>
          {title === undefined ? (
            <span />
          ) : (
            <h2 className={styles.cardTitle} id={headingId} ref={headingRef} tabIndex={-1}>
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      {lead === undefined ? null : <p className={styles.cardLead}>{lead}</p>}
      {children}
    </section>
  );
}

/** What a card holds besides its rows: tiles, a preview, a form, a list. */
export function SettingsCardBody({ children }: { children: ReactNode }) {
  return <div className={styles.cardBody}>{children}</div>;
}
