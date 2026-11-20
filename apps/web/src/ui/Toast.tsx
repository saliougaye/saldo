'use client';

import { motion } from '@saldo/ui';
import { useEffect } from 'react';
import { Icon } from './Icon';
import styles from './Toast.module.css';

/** docs/redesign.md 2.5: a toast with «Annulla» stays 5 seconds. */
export const UNDO_TOAST_MS = motion.undoToastMs;

interface Props {
  message: string;
  /** None for a plain confirmation («Modifiche salvate»): the line only says what happened. */
  action?: { label: string; onClick: () => void; busy?: boolean };
  durationMs: number;
  /** Called once `durationMs` has passed. Keep it stable (`useCallback`): a new one restarts the timer. */
  onDismiss: () => void;
}

/**
 * The mockup's `.toast`: one status line, with one action or none. Base UI's `Toast` manages a queue of
 * many; a single toast driven by the URL needs none of that, so this is a plain component.
 */
export function Toast({ message, action, durationMs, onDismiss }: Props) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [durationMs, onDismiss]);
  return (
    <div className={styles.toast} role="status">
      <Icon name="check" size={16} className={styles.check} />
      <span className={styles.message}>{message}</span>
      {action === undefined ? null : (
        <button
          type="button"
          className={styles.action}
          onClick={action.onClick}
          disabled={action.busy === true}
          aria-busy={action.busy === true}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
