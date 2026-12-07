'use client';

import { useState, useTransition } from 'react';
import { ConfirmDialog } from '../../../src/ui/ConfirmDialog';
import formStyles from '../../../src/ui/form/form.module.css';
import { Icon } from '../../../src/ui/Icon';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

interface Props {
  id: string;
  name: string;
  /** The row's version as the card loaded it: a phone's edit since then is a `conflict` (§17.4.2). */
  updatedAt: string;
  /** The button's own text where the context names the account already: «Archivia» in its form. */
  label?: string;
  /** In the foot of «Modifica conto»: the outlined danger action of the forms. */
  inForm?: boolean;
}

/**
 * «Archivia conto» and its question (§5.6, redesign 3.4). The card already hides the button when the account
 * holds open goals; `holdsGoals` still reads here for a goal a phone added a second ago. The toast after it has
 * «Annulla» (`useAccountWrites`).
 */
export function ArchiveAccount({ id, name, updatedAt, label, inForm = false }: Props) {
  const { t, writes } = useAccounts();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = () => {
    if (pending) return;
    startTransition(async () => {
      const refused = await writes.archive(id, name, updatedAt);
      if (refused === null) setOpen(false);
      else setError(refused);
    });
  };

  return (
    <>
      <button
        type="button"
        className={inForm ? formStyles.dangerAction : styles.footAction}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        <Icon name="archive" size={15} />
        {label ?? t('accounts.archive')}
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (pending) return;
          setOpen(next);
        }}
        title={t('accounts.archiveConfirmTitle', { name })}
        body={t('accounts.archiveConfirmBody')}
        error={error ?? undefined}
        confirmLabel={t('common.archive')}
        cancelLabel={t('common.cancel')}
        busy={pending}
        busyLabel={t('common.loading')}
        onConfirm={confirm}
      />
    </>
  );
}
