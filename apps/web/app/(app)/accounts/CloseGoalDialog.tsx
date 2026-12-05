'use client';

import { useState } from 'react';
import { ConfirmDialog } from '../../../src/ui/ConfirmDialog';
import { VisuallyHidden } from '../../../src/ui/VisuallyHidden';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

/**
 * «Chiudi obiettivo» (§6.38 v2, D6): a funded goal asks what happened to the money. «Tornano liberi» closes it
 * here; «Li ho spesi» opens the expense in the right card, and saving it closes the goal. «Chiudi obiettivo» stays
 * off until a choice. An empty goal only confirms. The toast after a close has «Annulla» (D7).
 */
export function CloseGoalDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  id: string;
  name: string;
  updatedAt: string;
  saved: number;
  parentName: string;
}) {
  const { t, money, url, focus, writes } = useAccounts();
  const [choice, setChoice] = useState<'free' | 'spent' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const funded = props.saved > 0;
  const amount = money(props.saved);

  const confirm = async () => {
    if (busy) return;
    if (funded && choice === 'spent') {
      props.onOpenChange(false);
      focus.requestDetail();
      url.select({ kind: 'goal', id: props.id, view: 'spend' });
      return;
    }
    setBusy(true);
    const refused = await writes.closeGoal(props.id, props.updatedAt, funded ? amount : null);
    setBusy(false);
    if (refused !== null) setError(refused);
    else props.onOpenChange(false);
  };

  return (
    <ConfirmDialog
      open={props.open}
      onOpenChange={(next) => {
        if (busy) return;
        if (next) {
          setChoice(null);
          setError(null);
        }
        props.onOpenChange(next);
      }}
      title={t('goals.closeConfirmTitle', { name: props.name })}
      body={funded ? t('goals.closeQuestion', { amount }) : t('goals.closeEmpty')}
      confirmLabel={t('goals.close')}
      cancelLabel={t('common.cancel')}
      busy={busy}
      busyLabel={t('common.loading')}
      {...(error === null ? {} : { error })}
      confirmDisabled={funded && choice === null}
      onConfirm={() => void confirm()}
    >
      {funded ? (
        <fieldset className={styles.closeChoices}>
          <legend>
            <VisuallyHidden>{t('goals.closeQuestion', { amount })}</VisuallyHidden>
          </legend>
          <label className={styles.closeChoice}>
            <input
              type="radio"
              name="close"
              checked={choice === 'free'}
              onChange={() => setChoice('free')}
            />
            <span className={styles.closeChoiceText}>
              <span>{t('goals.closeFree', { name: props.parentName })}</span>
              <small className={styles.muted}>{t('goals.closeFreeHint')}</small>
            </span>
          </label>
          <label className={styles.closeChoice}>
            <input
              type="radio"
              name="close"
              checked={choice === 'spent'}
              onChange={() => setChoice('spent')}
            />
            <span className={styles.closeChoiceText}>
              <span>{t('goals.closeSpent', { amount })}</span>
              <small className={styles.muted}>{t('goals.closeSpentHint')}</small>
            </span>
          </label>
        </fieldset>
      ) : null}
    </ConfirmDialog>
  );
}
