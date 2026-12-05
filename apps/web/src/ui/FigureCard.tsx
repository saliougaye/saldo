// apps/web/src/ui/FigureCard.tsx
import type { CurrencyCode } from '@saldo/core';
import { type AppLocale, formatMoneyParts, type SignDisplay } from '@saldo/i18n/format';
import type { IconName } from '@saldo/ui';
import { type ReactNode, useId } from 'react';
import styles from './FigureCard.module.css';
import { Icon } from './Icon';

export type FigureTone = 'ink' | 'positive' | 'muted' | 'accent';

/**
 * The figure card of redesign v2 (docs/redesign.md 2.2): an icon in a circle, a label, a hero amount
 * with small cents, and one or two lines under it. `compact` is the one-row card of «Spese fisse» on
 * the phone: the label on the left, a short value on the right, and its `children` (a bar) under both.
 * `compact="phone"` keeps the full card on a wider screen. The label names the card (a region).
 */
export function FigureCard({
  icon,
  tone = 'ink',
  label,
  value,
  lines = [],
  compact = false,
  children,
}: {
  icon: IconName;
  tone?: FigureTone;
  label: string;
  value: ReactNode;
  lines?: readonly ReactNode[];
  compact?: boolean | 'phone';
  children?: ReactNode;
}) {
  const labelId = useId();
  const compactClass = compact === 'phone' ? styles.compactPhone : compact ? styles.compact : '';
  return (
    <section className={`${styles.card} ${compactClass}`} aria-labelledby={labelId}>
      <div className={styles.head}>
        <span className={`${styles.icon} ${styles[tone]}`} aria-hidden="true">
          <Icon name={icon} size={15} />
        </span>
        <span className={styles.label} id={labelId}>
          {label}
        </span>
      </div>
      <div className={styles.value}>{value}</div>
      {lines.length === 0 ? null : (
        <div className={styles.lines}>
          {lines.map((line, index) => (
            // The lines never change order: the index is the identity.
            // biome-ignore lint/suspicious/noArrayIndexKey: static lines of one card
            <p key={index} className={styles.line}>
              {line}
            </p>
          ))}
        </div>
      )}
      {children === undefined ? null : <div className={styles.extra}>{children}</div>}
    </section>
  );
}

/**
 * The hero amount of a figure card: the whole part big, the cents and the symbol small and muted.
 * `prefix` is a sign the design puts before a figure that is an estimate (`≈`).
 */
export function FigureAmount({
  minor,
  currency,
  locale,
  sign = 'negative',
  prefix,
}: {
  minor: number;
  currency: CurrencyCode;
  locale: AppLocale;
  sign?: SignDisplay;
  prefix?: string;
}) {
  const parts = formatMoneyParts(minor, currency, locale, sign);
  const small = (text: string) => <span className={styles.cents}>{text}</span>;
  return (
    <>
      {prefix === undefined ? null : `${prefix} `}
      {parts.sign}
      {parts.symbolPosition === 'prefix' ? small(parts.symbol) : null}
      {parts.integer}
      {parts.fraction === '' ? null : small(`${parts.decimalSeparator}${parts.fraction}`)}
      {parts.symbolPosition === 'suffix' ? small(` ${parts.symbol}`) : null}
    </>
  );
}
