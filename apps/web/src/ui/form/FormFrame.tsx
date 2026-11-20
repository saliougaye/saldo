// apps/web/src/ui/form/FormFrame.tsx
'use client';

import { type FormEvent, type ReactNode, useEffect } from 'react';
import { Button } from '../Button';
import { Icon } from '../Icon';
import styles from './form.module.css';

export interface FormFrameStrings {
  close: string;
  back: string;
  cancel: string;
  /** «Esc per chiudere». */
  escHint: string;
}

/**
 * A redesign v2 form on the desktop: it opens in place of the detail or of the page (docs/redesign.md §0.2).
 * The title row has an optional back arrow (from the second step of a form, as «Nuovo conto» after the type)
 * and a close button. The foot has the Esc hint, an optional danger action on the left («Archivia conto»),
 * «Annulla» and the submit button. It is a `<form>`: Enter in a field submits, Esc cancels.
 */
export function FormFrame({
  title,
  submitLabel,
  onSubmit,
  onCancel,
  onBack,
  submitDisabled = false,
  busy = false,
  danger,
  strings,
  children,
}: {
  title: string;
  submitLabel: string;
  onSubmit: () => void;
  onCancel: () => void;
  onBack?: () => void;
  submitDisabled?: boolean;
  busy?: boolean;
  danger?: ReactNode;
  strings: FormFrameStrings;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A popup inside the form (a select, a dialog) handles its own Escape first.
      if (event.key === 'Escape' && !event.defaultPrevented) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!submitDisabled && !busy) onSubmit();
  };

  return (
    <form className={styles.frame} onSubmit={submit} noValidate>
      <div className={styles.frameHead}>
        {onBack === undefined ? null : (
          <button
            type="button"
            className={styles.iconButton}
            onClick={onBack}
            aria-label={strings.back}
          >
            <Icon name="chevL" size={16} />
          </button>
        )}
        <h2 className={styles.frameTitle}>{title}</h2>
        <button
          type="button"
          className={styles.iconButton}
          onClick={onCancel}
          aria-label={strings.close}
        >
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className={styles.frameBody}>{children}</div>
      <div className={styles.frameFoot}>
        {danger ?? <span className={styles.hint}>{strings.escHint}</span>}
        {danger === undefined ? null : <span className={styles.hint} />}
        <Button type="button" variant="secondary" onClick={onCancel}>
          {strings.cancel}
        </Button>
        <Button type="submit" busy={busy} disabled={submitDisabled}>
          {submitLabel} <span className={styles.kbd}>↵</span>
        </Button>
      </div>
    </form>
  );
}
