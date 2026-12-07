// apps/web/src/ui/form/FormAmount.tsx
import type { ComponentProps } from 'react';
import { AmountField } from '../AmountField';
import styles from './form.module.css';

/**
 * A money field of a redesign v2 form (mockup `nuovo.html`, `.amt-field`): the label above, then the figure at the
 * size of the transaction form's amount, with the currency in faint ink and a rule under it. The field's own label
 * names it for a screen reader; the visible one is for the eye only.
 */
export function FormAmount(props: Omit<ComponentProps<typeof AmountField>, 'size'>) {
  return (
    <div className={styles.field}>
      <span className={styles.label} aria-hidden="true">
        {props.label}
      </span>
      <AmountField {...props} size="hero" />
    </div>
  );
}
