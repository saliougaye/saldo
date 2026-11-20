// apps/web/src/ui/form/AccountRadioList.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

export interface AccountChoice {
  id: string;
  name: string;
  /** «2570 € liberi», the balance: the caller formats it. */
  note: string;
  icon: IconName;
  colour: string;
}

/** «In quale conto» (mockup `.accpick`): one account, with its icon, name, a note and a radio. */
export function AccountRadioList({
  label,
  accounts,
  selected,
  onSelect,
}: {
  label: string;
  accounts: readonly AccountChoice[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className={styles.accounts} role="radiogroup" aria-label={label}>
      {accounts.map((account) => (
        // biome-ignore lint/a11y/useSemanticElements: a styled button in a radiogroup, not a native radio input.
        <button
          key={account.id}
          type="button"
          role="radio"
          aria-checked={account.id === selected}
          className={styles.account}
          onClick={() => onSelect(account.id)}
        >
          <span
            className={styles.tint}
            style={{ '--chip-colour': account.colour } as CSSProperties}
            aria-hidden="true"
          >
            <Icon name={account.icon} size={14} />
          </span>
          <span className={styles.accountText}>
            <span className={styles.accountName}>{account.name}</span>
            <span className={styles.accountNote}>{account.note}</span>
          </span>
          <span className={styles.radio} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
