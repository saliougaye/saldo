// apps/web/src/ui/PeriodPill.tsx
'use client';

import { isPlainClick, pushUrl } from '../client/pushUrl';
import { Icon } from './Icon';
import { PeriodPicker, type PeriodPickerConfig } from './PeriodPicker';
import styles from './PeriodPill.module.css';

export interface PeriodPillProps {
  /** «27 ott – 26 nov». */
  label: string;
  /** Null where there is no period to go to (the first one with data, or the current one). */
  previousHref: string | null;
  nextHref: string | null;
  previousLabel: string;
  nextLabel: string;
  /** `useIntentPrefetch` of the period before: a hover or a focus starts its queries (tRPC spec §04). */
  previousIntent?: IntentHandlers;
  nextIntent?: IntentHandlers;
  /** When given, the name opens the period picker, to jump to any period. */
  picker?: PeriodPickerConfig;
}

type IntentHandlers = { onPointerEnter: () => void; onFocus: () => void };

/**
 * The ‹ period › control of the page head (mockup `.pnav`). The period lives in the URL. A step is a real link, so
 * it opens in a new tab; a plain click changes the URL in the browser only (spec 2026-12-07 §05).
 */
export function PeriodPill({
  label,
  previousHref,
  nextHref,
  previousLabel,
  nextLabel,
  previousIntent,
  nextIntent,
  picker,
}: PeriodPillProps) {
  return (
    <div className={styles.pill}>
      <Step href={previousHref} label={previousLabel} icon="chevL" intent={previousIntent} />
      {picker === undefined ? (
        <span className={styles.label}>{label}</span>
      ) : (
        <PeriodPicker label={label} {...picker} />
      )}
      <Step href={nextHref} label={nextLabel} icon="chevR" intent={nextIntent} />
    </div>
  );
}

function Step({
  href,
  label,
  icon,
  intent,
}: {
  href: string | null;
  label: string;
  icon: 'chevL' | 'chevR';
  intent?: IntentHandlers;
}) {
  if (href === null) {
    return (
      <span className={`${styles.step} ${styles.off}`} aria-hidden="true">
        <Icon name={icon} size={16} />
      </span>
    );
  }
  return (
    <a
      className={styles.step}
      href={href}
      aria-label={label}
      onClick={(event) => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        pushUrl(href);
      }}
      {...intent}
    >
      <Icon name={icon} size={16} />
    </a>
  );
}
