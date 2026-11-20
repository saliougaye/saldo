// apps/web/src/ui/form/TypeChip.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

/**
 * The chosen account type at the top of the form (mockup `.tychip`). With `changeLabel` it is a button that
 * goes back to the type step («Cambia»). Without it (an edit form: the type cannot change) it only shows it.
 */
export function TypeChip({
  icon,
  colour,
  label,
  changeLabel,
  onChange,
}: {
  icon: IconName;
  colour: string;
  label: string;
  changeLabel?: string;
  onChange?: () => void;
}) {
  const editable = changeLabel !== undefined && onChange !== undefined;
  return (
    <button
      type="button"
      className={styles.typeChip}
      style={{ '--chip-colour': colour } as CSSProperties}
      onClick={onChange}
      disabled={!editable}
    >
      <span className={styles.tint} aria-hidden="true">
        <Icon name={icon} size={14} />
      </span>
      {label}
      {editable ? <span className={styles.typeChange}>{changeLabel}</span> : null}
    </button>
  );
}
