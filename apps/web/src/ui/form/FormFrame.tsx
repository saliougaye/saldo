// apps/web/src/ui/form/FormFrame.tsx
'use client';

import { type FormEvent, type KeyboardEvent, type ReactNode, type Ref, useId } from 'react';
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
 * «Annulla» and the submit button. It is a `<form>`: Enter in a field submits, Esc cancels. On the desktop the
 * foot sticks to the bottom of the window while the fields scroll; on the phone width the danger action takes a
 * row of its own under the two buttons, and the Esc hint goes.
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
  headingRef,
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
  /** The title takes the focus when the form opens in place of a detail (WCAG 2.4.3). */
  headingRef?: Ref<HTMLHeadingElement>;
  children: ReactNode;
}) {
  /**
   * Esc cancels only when the focus is in the form itself. A listener on the window also caught the Esc
   * that closes the command palette or a confirm over the form, and threw away what the user typed. A
   * popup the form renders through a portal (a select, a dialog) bubbles here in React but is not inside
   * the form's DOM, so it keeps its Esc for itself.
   */
  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
    onCancel();
  };

  // The form is named by its title: a landmark that a screen reader lists, and the tests find.
  const titleId = useId();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!submitDisabled && !busy) onSubmit();
  };

  return (
    <form
      className={styles.frame}
      aria-labelledby={titleId}
      onSubmit={submit}
      onKeyDown={onKeyDown}
      noValidate
    >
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
        <h2 className={styles.frameTitle} id={titleId} ref={headingRef} tabIndex={-1}>
          {title}
        </h2>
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
        {danger === undefined ? (
          <span className={styles.hint}>{strings.escHint}</span>
        ) : (
          <div className={styles.frameDanger}>{danger}</div>
        )}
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
