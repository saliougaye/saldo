'use client';

import { useState, useTransition } from 'react';
import type { AccountWriteError } from '../../../../src/server/write/accounts';
import { Button } from '../../../../src/ui/Button';
import { restoreGoalAction } from './actions';
import styles from './goals.module.css';

interface Props {
  id: string;
  label: string;
  busyLabel: string;
  /** Resolved by the page: `web.accounts.error_<error>` for each error, and a throw. */
  errors: Record<AccountWriteError | 'unexpected', string>;
  /** Why the button is disabled: a goal whose account is archived (§5.14). Present means disabled. */
  disabledNote?: string;
}

/** «Ripristina» for a closed goal; the action refreshes the page in place. */
export function RestoreGoal({ id, label, busyLabel, errors, disabledNote }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const restore = () => {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      let result: Awaited<ReturnType<typeof restoreGoalAction>>;
      try {
        result = await restoreGoalAction(id);
      } catch {
        setError(errors.unexpected);
        return;
      }
      // The action renders the page again (`refreshAfterWrite`): nothing to refresh here.
      if (result.ok) return;
      setError(errors[result.error]);
    });
  };

  return (
    <div className={styles.restore}>
      <Button
        variant="secondary"
        busy={pending}
        busyLabel={busyLabel}
        disabled={disabledNote !== undefined}
        onClick={restore}
      >
        {label}
      </Button>
      {error === null ? null : (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
      {disabledNote === undefined ? null : <span className={styles.note}>{disabledNote}</span>}
    </div>
  );
}
