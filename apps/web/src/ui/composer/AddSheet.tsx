// apps/web/src/ui/composer/AddSheet.tsx
'use client';

import { Dialog } from '@base-ui/react';
import { composerDateRange } from '@saldo/core';
import { formatMoneyParts } from '@saldo/i18n/format';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { Button } from '../Button';
import { DatePicker } from '../DatePicker';
import { Icon } from '../Icon';
import { Segmented } from '../Segmented';
import { isSubmitShortcut } from '../submitShortcut';
import { VisuallyHidden } from '../VisuallyHidden';
import styles from './composer.module.css';
import { RecentChips } from './RecentChips';
import { type ComposerProps, categoriesFor } from './types';
import { useComposer } from './useComposer';
import { WhereField } from './WhereField';

/**
 * The mobile browser's way to add (docs/redesign.md 2.3): a bar above the tab bar that becomes the floating
 * button while the page scrolls down and comes back when it scrolls up; it opens a sheet. In the sheet, the
 * Conto and Data chips open their choice in place. The amount uses the system keyboard. With a hardware keyboard,
 * ⌘↵ (Ctrl+↵) adds from any field, as «Aggiungi» does.
 */
export function AddSheet(props: ComposerProps) {
  const { strings } = props;
  const state = useComposer(props);
  const [ownOpen, setOwnOpen] = useState(false);
  const { open: controlled, onOpenChange } = props;
  const open = controlled ?? ownOpen;
  const setOpen = (next: boolean) => {
    if (controlled === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };
  const [mini, setMini] = useState(false);
  const [pick, setPick] = useState<'account' | 'date' | null>(null);
  const [busy, setBusy] = useState(false);
  // An add on its way: a second tap or ⌘↵ before the first one settles must not add the row twice.
  const adding = useRef(false);
  const range = composerDateRange(props.def, props.today);
  const parts = formatMoneyParts(0, props.currency, props.locale);
  const account = props.accounts.find((item) => item.id === state.values.accountId);
  const amountText = state.values.buffer.replace('.', parts.decimalSeparator);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      // A few pixels of slack, so a finger resting on the screen does not flip it back and forth.
      if (Math.abs(y - last) < 6) return;
      setMini(y > last && y > 40);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // A closed composer holds nothing: what the user typed goes with it, and the next opening starts on the
  // chosen day. Otherwise the bar could name one day while a kept amount still pointed at another.
  const { reset } = state;
  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  const submit = async () => {
    if (state.missing !== null || adding.current) return;
    adding.current = true;
    setBusy(true);
    try {
      const saved = await props.onSubmit(state.values, state.note);
      if (!saved) return;
      state.reset();
      setPick(null);
      setOpen(false);
    } finally {
      adding.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => setOpen(next)}>
      <Dialog.Trigger
        className={`${styles.addBar} ${mini ? styles.addBarMini : ''}`}
        aria-label={strings.bar}
      >
        <span className={styles.addBarIcon}>
          <Icon name="plus" size={20} />
        </span>
        <span className={styles.addBarText} aria-hidden="true">
          <span className={styles.barLabel}>{strings.bar}</span>
          <RecentChips recent={props.recent.slice(0, 2)} categories={props.categories} />
        </span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className={styles.backdrop} />
        <Dialog.Popup
          className={styles.sheet}
          onKeyDown={(event) => {
            if (!isSubmitShortcut(event)) return;
            event.preventDefault();
            if (!event.repeat) void submit();
          }}
        >
          <Dialog.Title>
            <VisuallyHidden>{strings.bar}</VisuallyHidden>
          </Dialog.Title>
          <span className={styles.sheetHandle} aria-hidden="true" />
          <div className={styles.sheetHead}>
            <Dialog.Close className={styles.sheetCancel}>{strings.cancel}</Dialog.Close>
            <Segmented
              label={strings.amount}
              value={state.values.kind === 'income' ? 'income' : 'expense'}
              options={[
                { value: 'expense', label: strings.expense },
                { value: 'income', label: strings.income },
              ]}
              onChange={(kind) => {
                if (kind !== state.values.kind) state.toggleSign();
              }}
            />
          </div>
          <div className={styles.sheetAmount}>
            <span className={styles.sheetSign}>{state.values.kind === 'income' ? '+' : '−'}</span>
            <input
              className={styles.sheetValue}
              // As wide as what it holds, so «−», the amount and «€» stay together in the middle (mockup).
              style={{ width: `${Math.max(1, amountText.length) + 0.5}ch` }}
              inputMode="decimal"
              placeholder="0"
              aria-label={strings.amount}
              value={amountText}
              onChange={(event) => state.setAmountText(event.target.value)}
            />
            <span className={styles.currency}>{parts.symbol}</span>
          </div>
          <div className={`${styles.sheetSection} ${styles.sheetWhere}`}>
            <WhereField
              className={styles.sheetWhereInput}
              value={state.values.description}
              onChange={(description) => state.set({ description })}
              onPick={(payee) =>
                state.choosePayee(
                  payee,
                  props.accounts.map((item) => item.id),
                )
              }
              suggest={props.suggest}
              placeholder={strings.whereShort}
              label={strings.whereShort}
            />
          </div>
          <div className={`${styles.sheetSection} ${styles.scrollRow}`}>
            {props.recent.map((payee) => {
              const colour = props.categories.find((item) => item.id === payee.categoryId)?.colour;
              return (
                <button
                  key={payee.description}
                  type="button"
                  className={styles.chip}
                  onClick={() =>
                    state.choosePayee(
                      payee,
                      props.accounts.map((item) => item.id),
                    )
                  }
                >
                  {/* The mockup's `.chip .dot`: the colour of the category that the payee fills in. */}
                  {colour === undefined ? null : (
                    <span
                      className={styles.payeeDot}
                      style={{ '--chip-colour': colour } as CSSProperties}
                      aria-hidden="true"
                    />
                  )}
                  {payee.description}
                </button>
              );
            })}
          </div>
          <div
            className={`${styles.sheetSection} ${styles.scrollRow}`}
            role="radiogroup"
            aria-label={strings.category}
          >
            {categoriesFor(props.categories, state.values.kind).map((category) => (
              // biome-ignore lint/a11y/useSemanticElements: one choice of the radio group above
              <button
                key={category.id}
                type="button"
                role="radio"
                aria-checked={category.id === state.values.categoryId}
                disabled={category.disabled === true}
                className={styles.categoryTile}
                style={{ '--chip-colour': category.colour } as CSSProperties}
                onClick={() => state.set({ categoryId: category.id })}
              >
                <span className={styles.categoryCircle}>
                  <Icon name={category.icon} size={16} />
                </span>
                {category.name}
              </button>
            ))}
          </div>
          <div className={`${styles.sheetSection} ${styles.sheetChips}`}>
            <button
              type="button"
              className={styles.chip}
              aria-expanded={pick === 'account'}
              onClick={() => setPick(pick === 'account' ? null : 'account')}
            >
              <Icon name={account?.icon ?? 'card'} size={14} />
              {account?.name ?? strings.account}
              <Icon name="chevD" size={12} className={styles.chipCaret} />
            </button>
            <button
              type="button"
              className={styles.chip}
              aria-expanded={pick === 'date'}
              onClick={() => setPick(pick === 'date' ? null : 'date')}
            >
              <Icon name="cal" size={14} />
              {state.values.date === props.today
                ? strings.today
                : strings.shortDate(state.values.date)}
              <Icon name="chevD" size={12} className={styles.chipCaret} />
            </button>
          </div>
          {pick === 'account' ? (
            <div className={styles.inlinePick}>
              {props.accounts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.item}
                  aria-pressed={item.id === state.values.accountId}
                  onClick={() => {
                    state.set({ accountId: item.id });
                    setPick(null);
                  }}
                >
                  <Icon name={item.icon} size={16} />
                  <span className={styles.itemName}>{item.name}</span>
                  <span className={styles.itemMeta}>{item.balanceLabel}</span>
                  <span className={styles.check}>
                    {item.id === state.values.accountId ? <Icon name="check" size={14} /> : null}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          {pick === 'date' ? (
            <div className={styles.inlinePick}>
              <DatePicker
                value={state.values.date}
                onChange={(date) => {
                  state.set({ date });
                  setPick(null);
                }}
                today={props.today}
                def={props.def}
                min={range.min}
                max={range.max}
                note={strings.periodLine(state.values.date)}
                roomy
                strings={strings}
              />
            </div>
          ) : null}
          <div className={styles.sheetFoot}>
            {state.missing === null ? null : (
              <span className={styles.hint}>
                {state.missing === 'amount'
                  ? strings.missing.amount
                  : state.missing === 'account'
                    ? strings.missing.account
                    : strings.missing.category}
              </span>
            )}
            <Button disabled={state.missing !== null} busy={busy} onClick={() => void submit()}>
              {strings.add}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
