// apps/web/src/ui/composer/Composer.tsx
'use client';

import { composerDateRange } from '@saldo/core';
import { formatMoneyParts } from '@saldo/i18n/format';
import {
  type FormEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { ignoresShortcut } from '../isEditable';
import { isSubmitShortcut } from '../submitShortcut';
import { ComposerChips } from './ComposerChips';
import styles from './composer.module.css';
import { RecentChips } from './RecentChips';
import type { ComposerProps } from './types';
import { useComposer } from './useComposer';
import { WhereField } from './WhereField';

/**
 * The desktop composer of Home and Transazioni (docs/redesign.md 2.3). Closed, it is the bar «Aggiungi una
 * spesa…» with the recent payees. A click, `N` or a digit opens it in place. Enter adds, and so does ⌘↵ (Ctrl+↵)
 * from any field. Escape closes.
 */
export function Composer(props: ComposerProps) {
  const { strings } = props;
  const state = useComposer(props);
  const [ownOpen, setOwnOpen] = useState(false);
  const { open: controlled, onOpenChange } = props;
  const open = controlled ?? ownOpen;
  const setOpen = useCallback(
    (next: boolean) => {
      if (controlled === undefined) setOwnOpen(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange],
  );
  const [showNote, setShowNote] = useState(false);
  const [busy, setBusy] = useState(false);
  // An add on its way: a second Enter or ⌘↵ before the first one settles must not add the row twice.
  const adding = useRef(false);
  // The mockup's `cmpHint`: «Inserisci un importo…» waits until the user types or tries to add.
  const [tried, setTried] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const firstKey = useRef<string | null>(null);
  const barRef = useRef<HTMLButtonElement>(null);
  const range = composerDateRange(props.def, props.today);
  const parts = formatMoneyParts(0, props.currency, props.locale);
  const income = state.values.kind === 'income';

  // `N` or a digit anywhere on the page opens the composer. The digit becomes the first of the amount.
  useEffect(() => {
    if (open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (ignoresShortcut(event)) return;
      // Below 760 px the bar is hidden and the add sheet takes over: a hidden composer must not open.
      if (barRef.current === null || barRef.current.offsetParent === null) return;
      const digit = /^[0-9]$/.test(event.key);
      if (!digit && event.key !== 'n' && event.key !== 'N') return;
      event.preventDefault();
      firstKey.current = digit ? event.key : null;
      setOpen(true);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) return;
    amountRef.current?.focus();
    if (firstKey.current !== null) {
      state.setAmountText(firstKey.current);
      firstKey.current = null;
    }
  }, [open, state.setAmountText]);

  // A closed composer holds nothing: what the user typed goes with it, and the next opening starts on the
  // chosen day. Otherwise the bar could name one day while a kept amount still pointed at another.
  const { reset } = state;
  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  const close = () => {
    setOpen(false);
    setShowNote(false);
    setTried(false);
  };

  /** What «Aggiungi» does: nothing while a field is missing or an add is on its way. */
  const add = async () => {
    if (state.missing !== null || adding.current) return;
    adding.current = true;
    setBusy(true);
    try {
      const saved = await props.onSubmit(state.values, state.note);
      if (!saved) return;
      state.reset();
      setShowNote(false);
      setTried(false);
      amountRef.current?.focus();
    } finally {
      adding.current = false;
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void add();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    // ⌘↵ adds from any field, the note and the popovers of the chips too. A held key repeats: one add.
    if (isSubmitShortcut(event)) {
      event.preventDefault();
      if (event.repeat) return;
      if (state.missing !== null) setTried(true);
      void add();
      return;
    }
    // The disabled «Aggiungi» does not submit on Enter: the hint says what is missing.
    if (event.key === 'Enter' && state.missing !== null) setTried(true);
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
    close();
  };

  if (!open) {
    return (
      <button ref={barRef} type="button" className={styles.bar} onClick={() => setOpen(true)}>
        <span className={styles.barIcon}>
          <Icon name="plus" size={18} />
        </span>
        <span className={styles.barLabel}>{strings.bar}</span>
        <RecentChips recent={props.recent.slice(0, 3)} categories={props.categories} />
        <kbd className={styles.kbd}>N</kbd>
      </button>
    );
  }

  const started = tried || state.values.buffer !== '' || state.values.description.trim() !== '';
  const missingText =
    state.missing === null || !started ? null : missingLabel(state.missing, strings);

  return (
    <form className={styles.open} onSubmit={submit} onKeyDown={onKeyDown} noValidate>
      <div className={styles.line}>
        <button
          type="button"
          className={`${styles.sign} ${income ? styles.signIncome : ''}`}
          onClick={state.toggleSign}
          aria-label={income ? strings.switchToExpense : strings.switchToIncome}
        >
          {income ? '+' : '−'}
        </button>
        <input
          ref={amountRef}
          className={styles.amount}
          inputMode="decimal"
          placeholder={`0${parts.decimalSeparator}00`}
          aria-label={strings.amount}
          value={state.values.buffer.replace('.', parts.decimalSeparator)}
          onChange={(event) => state.setAmountText(event.target.value)}
        />
        <span className={styles.currency}>{parts.symbol}</span>
        <span className={styles.separator} aria-hidden="true" />
        <WhereField
          value={state.values.description}
          onChange={(description) => state.set({ description })}
          onPick={(payee) =>
            state.choosePayee(
              payee,
              props.accounts.map((account) => account.id),
            )
          }
          suggest={props.suggest}
          placeholder={strings.where}
          label={strings.whereShort}
        />
      </div>
      {showNote ? (
        <div className={styles.note}>
          <input
            className={styles.noteInput}
            value={state.note}
            placeholder={strings.notePlaceholder}
            aria-label={strings.note}
            onChange={(event) => state.setNote(event.target.value)}
          />
        </div>
      ) : null}
      <div className={styles.chips}>
        <ComposerChips
          state={state}
          props={props}
          dateRange={range}
          showNote={showNote}
          onToggleNote={() => setShowNote((current) => !current)}
        />
        {/* One group, so a narrow box moves the hint and «Aggiungi» to a line of their own together. */}
        <span className={styles.actions}>
          {missingText === null ? null : <span className={styles.hint}>{missingText}</span>}
          <span className={styles.submit}>
            <Button type="submit" disabled={state.missing !== null} busy={busy}>
              {strings.add} <span className={styles.kbd}>↵</span>
            </Button>
          </span>
        </span>
      </div>
    </form>
  );
}

function missingLabel(
  missing: NonNullable<ReturnType<typeof useComposer>['missing']>,
  strings: ComposerProps['strings'],
): string {
  if (missing === 'amount') return strings.missing.amount;
  if (missing === 'account') return strings.missing.account;
  return strings.missing.category;
}
