'use client';

import { Dialog } from '@base-ui/react';
import { addDays, changeKind, type MissingField, NEUTRAL_COLOR_INDEX } from '@saldo/core';
import { formatDayMonth, formatMoney, formatMoneyParts } from '@saldo/i18n/format';
import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { accountsFor, type FormView } from '../../../src/features/transactions/formView';
import { useTransactionForm } from '../../../src/features/transactions/useTransactionForm';
import { writeFailed } from '../../../src/features/transactions/writeErrors';
import { dateFieldStrings, periodLine } from '../../../src/i18n/dateFieldStrings';
import { AmountField } from '../../../src/ui/AmountField';
import { AsyncSection } from '../../../src/ui/AsyncSection';
import { DateField } from '../../../src/ui/DateField';
import { CategoryGrid } from '../../../src/ui/form/CategoryGrid';
import { ChipGroup } from '../../../src/ui/form/ChipGroup';
import { Field, TextInput } from '../../../src/ui/form/Field';
import { SwitchRow } from '../../../src/ui/form/SwitchRow';
import { Icon } from '../../../src/ui/Icon';
import { paletteIndex } from '../../../src/ui/IconBox';
import { Segmented } from '../../../src/ui/Segmented';
import { useToast } from '../../../src/ui/ToastProvider';
import { VisuallyHidden } from '../../../src/ui/VisuallyHidden';
import styles from './transactions.module.css';
import { useTransactions, useTransactionsList } from './transactionsContext';

function colour(colorIndex: number): string {
  return `var(--category-${paletteIndex(colorIndex)})`;
}

/**
 * The edit form of a row (docs/redesign.md 3.2, mockup `editForm`): in the row on a wide screen, in a sheet on
 * the phone. It reads `transactions.form`; a row that is not there any more closes the form with a toast.
 */
export function RowEditor({ id }: { id: string }) {
  const { t } = useTransactions();
  return (
    <AsyncSection
      skeleton={<EditorSkeleton />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      <EditorLoader id={id} />
    </AsyncSection>
  );
}

function EditorSkeleton() {
  return <div className={`${styles.editor} ${styles.editorSkeleton}`} aria-hidden="true" />;
}

function EditorLoader({ id }: { id: string }) {
  const { t, open } = useTransactions();
  const trpc = useTRPC();
  const toast = useToast();
  const { data } = useSuspenseQuery(trpc.transactions.form.queryOptions({ id }));
  const missing = data === null;
  useEffect(() => {
    if (!missing) return;
    open(null);
    toast.show({ message: t('web.form.error_notFound') });
  }, [missing, open, toast, t]);
  if (data === null) return null;
  return <EditorForm view={data} />;
}

/** The field of a gap: the first control it names takes the focus. */
const FIELD_OF: Record<MissingField, string> = {
  amount: 'amount',
  account: 'account',
  category: 'category',
  destination: 'destination',
  sameAccount: 'destination',
  insufficientFunds: 'amount',
};

function EditorForm({ view }: { view: FormView & { note: string } }) {
  const env = useTransactions();
  const { t, locale, currency, today, def, rangeLabel, dayTitle, open } = env;
  const { source, writes, drafts } = useTransactionsList();
  const id = view.id ?? '';
  const row = [...source.days, ...source.upcomingDays]
    .flatMap((day) => day.rows)
    .find((item) => item.id === id);
  // A row of another period is not in the list: its name is its description, else its category.
  const rowName =
    row?.title ??
    (view.initial.description.trim() ||
      (view.categories.find((category) => category.id === view.initial.categoryId)?.name ?? ''));
  const form = useRef<HTMLFormElement>(null);
  const [allCategories, setAllCategories] = useState(false);
  const [tagText, setTagText] = useState('');
  const state = useTransactionForm({
    view,
    draft: drafts.get(id),
    onSaved: (savedId) => {
      writes.saved(savedId);
      // A row that is not in this period's list saves without the optimistic change: close it now.
      if (row === undefined) open(null);
    },
    failed: (reason) => writeFailed(t, reason),
    optimistic:
      row === undefined
        ? undefined
        : {
            apply: (variables) => writes.applyEdit(row, variables),
            refused: (draft) => {
              drafts.keep(id, draft);
              open(id);
            },
          },
  });
  const { values } = state;
  const transfer = values.kind === 'transfer';
  const parts = formatMoneyParts(0, currency, locale, 'never');

  // A draft brought back after a refusal is the state of this form now.
  useEffect(() => drafts.drop(id), [drafts, id]);

  // The form opens on the amount, as the phone's keypad does.
  useEffect(() => {
    form.current
      ?.querySelector<HTMLInputElement>('[data-field="amount"] input')
      ?.focus({ preventScroll: true });
    form.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  // A save with a gap sends the focus to the field that misses.
  const { missing } = state;
  useEffect(() => {
    if (missing === null) return;
    form.current
      ?.querySelector<HTMLElement>(
        `[data-field="${FIELD_OF[missing]}"] input, [data-field="${FIELD_OF[missing]}"] button`,
      )
      ?.focus();
  }, [missing]);

  const close = () => open(null);
  const save = () => {
    if (!state.dirty || state.saving) return;
    state.save();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      save();
      return;
    }
    if (event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault();
      close();
    }
  };

  const direction = values.kind === 'income' ? 'income' : 'expense';
  const categories = view.categories.filter((category) => category.direction === direction);
  const top = view.top[direction].flatMap((categoryId) => {
    const category = categories.find((entry) => entry.id === categoryId);
    return category === undefined ? [] : [category];
  });
  const chosen = categories.find((category) => category.id === values.categoryId);
  if (chosen !== undefined && !top.includes(chosen)) top.push(chosen);
  const tiles = allCategories || top.length === 0 ? categories : top;

  const accountChip = (account: FormView['accounts'][number]) => ({
    value: account.id,
    label: account.archived ? `${account.name} · ${t('accounts.archivedBadge')}` : account.name,
    icon: account.icon as IconName,
  });
  const flowAccounts = accountsFor(view, values.kind).map(accountChip);
  const allAccounts = view.accounts.map(accountChip);

  const addTag = async () => {
    const name = tagText.trim();
    if (name === '') return;
    const existing = state.tags.find((tag) => tag.name.toLowerCase() === name.toLowerCase());
    if (existing !== undefined) {
      if (!values.tagIds.includes(existing.id))
        state.set({ tagIds: [...values.tagIds, existing.id] });
    } else {
      await state.createTag(name);
    }
    setTagText('');
  };

  const money = (minor: number) => formatMoney(minor, currency, locale);
  const missingText =
    state.missing === null
      ? null
      : t(`txForm.missing_${state.missing}`, {
          available: money(state.transfer.preview.from?.now ?? 0),
        });

  return (
    <form
      ref={form}
      className={styles.editor}
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      onKeyDown={onKeyDown}
      noValidate
      aria-label={
        rowName === '' ? t('txForm.editTitle') : t('transactions.editRow', { name: rowName })
      }
      data-owns-keys=""
    >
      <div className={styles.editorHead}>
        <h2>{t('txForm.editTitle')}</h2>
        <span className={styles.unsaved}>{state.dirty ? t('transactions.unsaved') : ''}</span>
        <button
          type="button"
          className={styles.iconButton}
          onClick={close}
          aria-label={t('common.close')}
        >
          <Icon name="x" size={16} />
        </button>
      </div>

      <div className={styles.editorBody}>
        {transfer ? null : (
          <div className={`${styles.full} ${styles.kindSwitch}`}>
            <Segmented
              label={t('quickAdd.kind')}
              value={direction}
              options={[
                { value: 'expense', label: t('kinds.expense') },
                { value: 'income', label: t('kinds.income') },
              ]}
              onChange={(kind) => state.update((current) => changeKind(current, kind))}
            />
          </div>
        )}

        {/* The mockup's compact editor: the amount with «Dove» beside it, Conto with Data, Tag with Nota. */}
        <div className={styles.editorAmount} data-field="amount">
          <AmountField
            label={t('txForm.amount')}
            buffer={values.buffer}
            onChange={(buffer) => state.set({ buffer })}
            minorDigits={view.minorDigits}
            decimalSeparator={parts.decimalSeparator}
            sign={values.kind === 'expense' ? '−' : values.kind === 'income' ? '+' : ''}
            symbol={parts.symbol}
            symbolPosition={parts.symbolPosition}
            placeholder={
              view.minorDigits === 0
                ? '0'
                : `0${parts.decimalSeparator}${'0'.repeat(view.minorDigits)}`
            }
            invalid={state.missing !== null && FIELD_OF[state.missing] === 'amount'}
          />
        </div>

        <div className={styles.field}>
          <Field
            label={t(
              transfer
                ? 'txForm.description'
                : values.kind === 'income'
                  ? 'txForm.descriptionIncome'
                  : 'txForm.descriptionExpense',
            )}
          >
            {(fieldId) => (
              <TextInput
                id={fieldId}
                value={values.description}
                maxLength={120}
                autoComplete="off"
                onChange={(event) => state.set({ description: event.target.value })}
              />
            )}
          </Field>
        </div>

        {transfer ? (
          <>
            <div className={styles.field} data-field="account">
              <span className={styles.fieldLabel}>{t('txForm.from')}</span>
              <ChipGroup
                label={t('txForm.from')}
                options={allAccounts}
                selected={values.accountId === null ? [] : [values.accountId]}
                onToggle={(accountId) => state.set({ accountId })}
              />
            </div>
            <div className={styles.field} data-field="destination">
              <span className={styles.fieldLabel}>{t('txForm.to')}</span>
              <ChipGroup
                label={t('txForm.to')}
                options={allAccounts}
                selected={values.toAccountId === null ? [] : [values.toAccountId]}
                onToggle={(toAccountId) => state.set({ toAccountId })}
              />
            </div>
          </>
        ) : (
          <>
            <div className={`${styles.field} ${styles.full}`} data-field="category">
              <span className={styles.fieldLabel}>{t('txForm.category')}</span>
              <CategoryGrid
                label={t('txForm.category')}
                categories={tiles.map((category) => ({
                  id: category.id,
                  name: category.name,
                  icon: category.icon as IconName,
                  colour: colour(category.colorIndex ?? NEUTRAL_COLOR_INDEX),
                }))}
                selected={values.categoryId}
                onSelect={(categoryId) => state.set({ categoryId })}
                columns={4}
              />
              {top.length > 0 && categories.length > top.length ? (
                <button
                  type="button"
                  className={styles.fmore}
                  aria-expanded={allCategories}
                  onClick={() => setAllCategories((current) => !current)}
                >
                  {allCategories ? t('transactions.showLess') : t('txForm.allCategories')}
                  <Icon name="chevD" size={13} className={styles.chevron} />
                </button>
              ) : null}
            </div>
            <div className={styles.field} data-field="account">
              <span className={styles.fieldLabel}>{t('txForm.account')}</span>
              <ChipGroup
                label={t('txForm.account')}
                options={flowAccounts}
                selected={values.accountId === null ? [] : [values.accountId]}
                onToggle={(accountId) => state.set({ accountId })}
              />
            </div>
          </>
        )}

        <div className={styles.field}>
          <span className={styles.fieldLabel}>{t('txForm.date')}</span>
          <span className={styles.dateStep}>
            <button
              type="button"
              className={styles.iconButton}
              onClick={() => state.set({ date: addDays(values.date, -1) })}
              aria-label={t('transactions.dayBefore')}
            >
              <Icon name="chevL" size={14} />
            </button>
            <DateField
              className={styles.dateStepDay}
              value={values.date}
              onChange={(date) => state.set({ date })}
              today={today}
              max={addDays(today, 366)}
              def={def}
              note={periodLine(t, def, today, rangeLabel)}
              strings={dateFieldStrings(t, locale, today)}
            >
              <output aria-live="polite">
                {dayTitle(values.date)} {formatDayMonth(values.date, locale)}
              </output>
            </DateField>
            <button
              type="button"
              className={styles.iconButton}
              onClick={() => state.set({ date: addDays(values.date, 1) })}
              aria-label={t('transactions.dayAfter')}
              disabled={values.date >= addDays(today, 366)}
            >
              <Icon name="chevR" size={14} />
            </button>
          </span>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>{t('transactions.tags')}</span>
          <div className={styles.tagRow}>
            {state.tags.length === 0 ? null : (
              <ChipGroup
                label={t('transactions.tags')}
                options={state.tags.map((tag) => ({ value: tag.id, label: `#${tag.name}` }))}
                selected={values.tagIds}
                onToggle={(tagId) =>
                  state.set({
                    tagIds: values.tagIds.includes(tagId)
                      ? values.tagIds.filter((item) => item !== tagId)
                      : [...values.tagIds, tagId],
                  })
                }
              />
            )}
            <label className={styles.tagNew}>
              <Icon name="plus" size={13} />
              <VisuallyHidden>{t('txForm.tagsPlaceholder')}</VisuallyHidden>
              <input
                value={tagText}
                placeholder={t('web.composer.newTagPlaceholder')}
                maxLength={40}
                autoComplete="off"
                onChange={(event) => setTagText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.metaKey || event.ctrlKey) return;
                  event.preventDefault();
                  void addTag();
                }}
              />
            </label>
          </div>
        </div>

        <div className={styles.field}>
          <Field label={t('transactions.detailNote')}>
            {(fieldId) => (
              <textarea
                id={fieldId}
                className={styles.textarea}
                rows={2}
                maxLength={1000}
                value={state.note}
                placeholder={t('web.composer.notePlaceholder')}
                onChange={(event) => state.setNote(event.target.value)}
              />
            )}
          </Field>
        </div>

        <div className={styles.full}>
          <SwitchRow
            title={t('txForm.exclude')}
            hint={t('txForm.excludeNote')}
            checked={values.excludeFromTotals}
            onChange={(excludeFromTotals) => state.set({ excludeFromTotals })}
          />
        </div>

        {view.recurring ? (
          <p className={`${styles.full} ${styles.recurringNote}`}>
            <Icon name="repeat" size={14} />
            <span>{t('transactions.recurringNote')}</span>
          </p>
        ) : null}
      </div>

      <div className={styles.editorFoot}>
        <button
          type="button"
          className={styles.delete}
          onClick={() => {
            if (row !== undefined) writes.remove(row, view.updatedAt);
          }}
          disabled={row === undefined}
        >
          {t('common.delete')}
        </button>
        <span className={styles.editorHint} role="alert">
          {missingText ?? state.error ?? ''}
        </span>
        <button
          type="submit"
          className={`${styles.button} ${styles.buttonInk} ${styles.save}`}
          aria-disabled={!state.dirty || state.saving}
          aria-busy={state.saving}
          aria-keyshortcuts="Meta+Enter Control+Enter"
        >
          {t('txForm.save')}
          <kbd className={styles.kbdInk}>⌘↵</kbd>
        </button>
      </div>
    </form>
  );
}

/**
 * The edit form outside the list: a bottom sheet below 760 px (mockup `layerHTML`, the phone), and a dialog
 * on a wider screen when the open row is not drawn in the list. `?t=` can name a row of another period (a
 * link of Conti, Statistiche or the MCP) or a row that the filters hide; `transactions.form` reads it by id.
 */
export function RowLayer({ open: shown, dialog }: { open: boolean; dialog: boolean }) {
  const { t, openId, open } = useTransactions();
  return (
    <Dialog.Root
      open={shown}
      onOpenChange={(next) => {
        if (!next) open(null);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={styles.backdrop} />
        <Dialog.Popup className={`${styles.sheet} ${dialog ? styles.rowDialog : ''}`}>
          <Dialog.Title>
            <VisuallyHidden>{t('txForm.editTitle')}</VisuallyHidden>
          </Dialog.Title>
          <span className={styles.handle} aria-hidden="true" />
          {openId === null ? null : <RowEditor id={openId} />}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
