// apps/web/src/ui/PeriodPill.tsx
import { AppLink } from './AppLink';
import { Icon } from './Icon';
import styles from './PeriodPill.module.css';

export interface PeriodPillProps {
  /** «27 ott – 26 nov». */
  label: string;
  /** Null where there is no period to go to (the first one with data, or the current one). */
  previousHref: string | null;
  nextHref: string | null;
  previousLabel: string;
  nextLabel: string;
}

/** The ‹ period › control of the page head (mockup `.pnav`). The period lives in the URL. */
export function PeriodPill({
  label,
  previousHref,
  nextHref,
  previousLabel,
  nextLabel,
}: PeriodPillProps) {
  return (
    <div className={styles.pill}>
      <Step href={previousHref} label={previousLabel} icon="chevL" />
      <span className={styles.label}>{label}</span>
      <Step href={nextHref} label={nextLabel} icon="chevR" />
    </div>
  );
}

function Step({
  href,
  label,
  icon,
}: {
  href: string | null;
  label: string;
  icon: 'chevL' | 'chevR';
}) {
  if (href === null) {
    return (
      <span className={`${styles.step} ${styles.off}`} aria-hidden="true">
        <Icon name={icon} size={16} />
      </span>
    );
  }
  return (
    <AppLink className={styles.step} href={href} aria-label={label} scroll={false}>
      <Icon name={icon} size={16} />
    </AppLink>
  );
}
