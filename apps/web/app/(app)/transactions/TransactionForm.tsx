'use client';

import {
  amountBufferToMinor,
  type CurrencyCode,
  canCreateTag,
  changeKind,
  dateChoices,
  type LocalDate,
  type MissingField,
  minorToAmountBuffer,
  type PeriodDef,
  type TransactionKind,
  tagSuggestions,
} from '@saldo/core';
import { type AppLocale, formatMoney, formatMoneyParts } from '@saldo/i18n/format';
import { plural, type Translate } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { accountsFor, type FormView } from '../../../src/features/transactions/formView';
import {
  type CloseUndoToken,
  useTransactionForm,
} from '../../../src/features/transactions/useTransactionForm';
import { writeFailed } from '../../../src/features/transactions/writeErrors';
import { dateFieldStrings } from '../../../src/i18n/dateFieldStrings';
import { Alert } from '../../../src/ui/Alert';
import { AmountField } from '../../../src/ui/AmountField';
import { Button } from '../../../src/ui/Button';
import { DateField } from '../../../src/ui/DateField';
import { Icon } from '../../../src/ui/Icon';
import { IconBox } from '../../../src/ui/IconBox';
import { Segmented } from '../../../src/ui/Segmented';
import { Select, type SelectOption } from '../../../src/ui/Select';
import { Switch } from '../../../src/ui/Switch';
import { TextField } from '../../../src/ui/TextField';
import styles from './TransactionForm.module.css';

interface Props {
  view: FormView & { note: string };
  t: Translate;
  locale: AppLocale;
  currency: CurrencyCode;
  /** The period rule: the calendar marks where each period starts. Conti's forms go without it. */
  def?: PeriodDef;
  /** The line under the calendar: «Periodo in corso, 27 nov – 26 dic.» */
  periodLine?: (date: LocalDate) => string;
  /** «Annulla». */
  onCancel: () => void;
  /** After the server accepts the write, with the saved id and the close token of «Li ho spesi» (D7). */
  onSaved: (id: string, closeUndo: CloseUndoToken | null) => void;
}

const KINDS: readonly TransactionKind[] = ['expense', 'income', 'transfer'];

/** Which field a gap names, so pressing save can move the focus onto it. */
const FIELD_OF: Record<MissingField, string> = {
  amount: 'amount',
  account: 'account',
  category: 'category',
  destination: 'destination',
  sameAccount: 'destination',
  insufficientFunds: 'amount',
};

/**
 * «Nuova transazione» on the web (§17.1.7): the full form of `?new`, in the dialog. Every rule is
 * `@saldo/core`'s, through `useTransactionForm`, which the row editor of Transactions shares; this component
 * only wires the fields to it.
 */
export function TransactionForm({
  view,
  t,
  locale,
  currency,
  def,
  periodLine,
  onCancel,
  onSaved,
}: Props) {
  const form = useRef<HTMLFormElement>(null);
  const state = useTransactionForm({
    view,
    onSaved,
    failed: (reason) => writeFailed(t, reason),
  });
  const { values, set } = state;
  const [tagQuery, setTagQuery] = useState('');
  // The suggestions appear when the tag field first takes the focus and stay: collapsing them on
  // blur moved everything below by a row between a press and its click (the «Escludi» switch lost
  // its first click), and kept Tab from ever reaching them.
  const [tagsOpen, setTagsOpen] = useState(false);
  const [allCategories, setAllCategories] = useState(false);
  // «Dettagli» opens by itself on a row that has one: tags, «Escludi dai totali» or a repeat show as
  // fields when the transaction has them (spec 2026-10-21, §02). Otherwise it is one closed row.
  const [detailsOpen, setDetailsOpen] = useState(
    view.initial.tagIds.length > 0 || view.initial.excludeFromTotals || view.recurring,
  );
  const { minorDigits } = view;
  const { today } = view;
  const parts = formatMoneyParts(0, currency, locale, 'never');
  const { decimalSeparator, symbol, symbolPosition } = parts;
  // A hidden new form and an edit form can be in the DOM together: their ids must differ.
  const dateId = useId();
  const tagsId = useId();

  const money = (minor: number) => formatMoney(minor, currency, locale);
  const { preview, overdrawn, overpays, fills } = state.transfer;
  const transfer = values.kind === 'transfer';
  const amount = amountBufferToMinor(values.buffer, minorDigits);
  const tags = state.tags;

  const direction = values.kind === 'income' ? 'income' : 'expense';
  const categories = view.categories.filter((category) => category.direction === direction);
  const tiles = view.top[direction].flatMap((id) => {
    const category = categories.find((entry) => entry.id === id);
    return category === undefined ? [] : [category];
  });
  // A category chosen from the full list stays visible as one more tile, selected.
  const chosen = categories.find((category) => category.id === values.categoryId);
  if (chosen !== undefined && !tiles.includes(chosen)) tiles.push(chosen);

  const suggestions = tagSuggestions(tags, [], tagQuery, values.tagIds);
  const creatable = canCreateTag(tags, tagQuery);

  // Only the edited row's own account or category can be archived (`formView`): it says so, as the
  // list's filter menus do.
  const accountOption = (account: FormView['accounts'][number]): SelectOption => ({
    value: account.id,
    label: account.archived ? `${account.name} · ${t('accounts.archivedBadge')}` : account.name,
    icon: account.icon as IconName,
    colorIndex: account.colorIndex,
    hint: money(account.balanceNow),
  });
  const accountOptions = view.accounts.map(accountOption);
  // An expense or an income never sits on a pocket (§5.14), bar the one the edited row uses.
  const flowAccountOptions = accountsFor(view, values.kind).map(accountOption);

  const problem =
    state.missing !== null
      ? t(`txForm.missing_${state.missing}`, { available: money(preview.from?.now ?? 0) })
      : state.error;
  const invalid = (field: string) => state.missing !== null && FIELD_OF[state.missing] === field;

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

  // The new form opens on the amount, as the phone's keypad does. The panel is on screen already, so
  // the browser needs no scroll.
  useEffect(() => {
    form.current
      ?.querySelector<HTMLElement>('[data-field="amount"] input')
      ?.focus({ preventScroll: true });
  }, []);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    state.save();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      state.save();
      return;
    }
    // In a field Esc leaves the field; the next Esc closes the panel (`Panel` skips editable targets).
    if (
      event.key === 'Escape' &&
      (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
    ) {
      event.target.blur();
    }
  };

  const addTag = (id: string) => {
    set({ tagIds: [...values.tagIds, id] });
    setTagQuery('');
  };

  const createTag = (name: string) => {
    void state.createTag(name).then((id) => {
      if (id !== null) setTagQuery('');
    });
  };

  // Enter in the tag field picks a tag instead of submitting the form.
  const onTagKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    const first = suggestions[0];
    if (first !== undefined && tagQuery.trim() !== '') addTag(first.id);
    else if (creatable) createTag(tagQuery.trim());
  };

  const balanceNote =
    preview.from === null
      ? null
      : preview.from.now === preview.from.after
        ? t('txForm.balanceNow', { now: money(preview.from.now) })
        : t('txForm.balanceAfter', {
            now: money(preview.from.now),
            after: money(preview.from.after),
          });

  // What the closed «Dettagli» row says is set, as the phone's form says it.
  const detailsParts = [
    values.tagIds.length > 0 ? plural(t, locale, 'txForm.detailsTags', values.tagIds.length) : null,
    values.excludeFromTotals ? t('txForm.exclude') : null,
    view.recurring ? t('web.form.repeatRecurring') : null,
  ].filter((part): part is string => part !== null);
  const detailsSummary =
    detailsParts.length === 0 ? t('txForm.detailsNone') : detailsParts.join(' · ');

  const placeholder = minorDigits === 0 ? '0' : `0${decimalSeparator}${'0'.repeat(minorDigits)}`;
  const tagName = (id: string) => tags.find((tag) => tag.id === id)?.name ?? id;

  return (
    <form
      className={styles.form}
      ref={form}
      onSubmit={onSubmit}
      onKeyDown={onKeyDown}
      noValidate
      // N, E and ↑ ↓ do nothing while the form is open, even with the focus on the page (`ignoresShortcut`).
      data-owns-keys=""
    >
      {/* The panel's own heading already names the form; this is its visible title. */}
      <p className={styles.title} aria-hidden="true">
        {t(view.mode === 'new' ? 'txForm.newTitle' : 'txForm.editTitle')}
      </p>

      <Segmented
        label={t('web.form.kind')}
        value={values.kind}
        options={KINDS.map((kind) => ({ value: kind, label: t(`kinds.${kind}`) }))}
        onChange={(kind) => {
          state.update((current) => changeKind(current, kind));
          setAllCategories(false);
        }}
      />

      <div data-field="amount">
        <AmountField
          label={t('txForm.amount')}
          buffer={values.buffer}
          onChange={(buffer) => set({ buffer })}
          minorDigits={minorDigits}
          decimalSeparator={decimalSeparator}
          sign={values.kind === 'expense' ? '−' : values.kind === 'income' ? '+' : ''}
          symbol={symbol}
          symbolPosition={symbolPosition}
          placeholder={placeholder}
          invalid={invalid('amount')}
        />
      </div>

      {transfer ? (
        <div className={styles.transfer}>
          <div className={styles.pair}>
            <div data-field="account">
              <Select
                label={t('txForm.from')}
                hintInTrigger={false}
                value={values.accountId}
                options={accountOptions}
                onChange={(accountId) => set({ accountId })}
                placeholder={t('txForm.from')}
                invalid={invalid('account')}
              />
            </div>
            <button
              type="button"
              className={styles.swap}
              aria-label={t('web.form.swap')}
              onClick={() => set({ accountId: values.toAccountId, toAccountId: values.accountId })}
            >
              <Icon name="swap" size={16} />
            </button>
            <div data-field="destination">
              <Select
                label={t('txForm.to')}
                hintInTrigger={false}
                value={values.toAccountId}
                options={accountOptions}
                onChange={(toAccountId) => set({ toAccountId })}
                placeholder={t('txForm.to')}
                invalid={invalid('destination')}
              />
            </div>
          </div>
          {balanceNote === null ? null : <p className={styles.faintNote}>{balanceNote}</p>}
          {overdrawn ? (
            <p className={styles.warning}>
              {t('txForm.missing_insufficientFunds', {
                available: money(preview.from?.now ?? 0),
              })}
            </p>
          ) : null}
          {overpays ? (
            <p className={styles.warning}>
              {t('txForm.cardInCredit', { amount: money(preview.to?.after ?? 0) })}
            </p>
          ) : null}
          {fills.length === 0 ? null : (
            <div className={styles.quick}>
              {fills.map((fill) => (
                <button
                  key={fill.key}
                  type="button"
                  className={styles.chip}
                  aria-pressed={amount === fill.minor}
                  onClick={() => set({ buffer: minorToAmountBuffer(fill.minor, minorDigits) })}
                >
                  {t(fill.key === 'balance' ? 'txForm.fillBalance' : 'txForm.fillMissing', {
                    amount: money(fill.minor),
                  })}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <TextField
            label={t(
              values.kind === 'income' ? 'txForm.descriptionIncome' : 'txForm.descriptionExpense',
            )}
            placeholder={t('web.form.descriptionPlaceholder')}
            value={values.description}
            maxLength={120}
            autoComplete="off"
            onChange={(event) => set({ description: event.target.value })}
          />

          <fieldset className={styles.field} data-field="category">
            <legend className={styles.label}>
              {t('txForm.category')} · {t('txForm.categoryMostUsed').toLocaleLowerCase(locale)}
            </legend>
            {categories.length === 0 ? (
              <p className={styles.faintNote}>{t('web.form.noCategories')}</p>
            ) : (
              <>
                {tiles.length === 0 ? null : (
                  <div className={styles.cats}>
                    {tiles.map((category) => (
                      <button
                        key={category.id}
                        type="button"
                        className={styles.cat}
                        aria-pressed={values.categoryId === category.id}
                        onClick={() => set({ categoryId: category.id })}
                      >
                        <IconBox
                          name={category.icon as IconName}
                          colorIndex={category.colorIndex}
                        />
                        <span className={styles.catName}>{category.name}</span>
                        {category.archived ? (
                          <span className={styles.catNote}>{t('categories.archivedBadge')}</span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                )}
                {allCategories ? (
                  <Select
                    label={t('txForm.allCategories')}
                    value={values.categoryId}
                    defaultOpen
                    options={categories.map((category) => ({
                      value: category.id,
                      label: `${category.child ? `— ${category.name}` : category.name}${
                        category.archived ? ` · ${t('categories.archivedBadge')}` : ''
                      }`,
                      icon: category.icon as IconName,
                      colorIndex: category.colorIndex,
                    }))}
                    onChange={(categoryId) => {
                      set({ categoryId });
                      setAllCategories(false);
                    }}
                    placeholder={t('txForm.category')}
                    invalid={invalid('category')}
                  />
                ) : (
                  <button
                    type="button"
                    className={styles.linkish}
                    onClick={() => setAllCategories(true)}
                  >
                    {t('txForm.allCategories')}
                  </button>
                )}
              </>
            )}
          </fieldset>
        </>
      )}

      <div className={styles.two}>
        {transfer ? null : (
          <div data-field="account">
            {flowAccountOptions.length === 0 ? (
              <p className={styles.faintNote}>{t('web.form.noAccounts')}</p>
            ) : (
              <Select
                label={t('txForm.account')}
                value={values.accountId}
                options={flowAccountOptions}
                onChange={(accountId) => set({ accountId })}
                placeholder={t('txForm.account')}
                invalid={invalid('account')}
              />
            )}
          </div>
        )}
        <div className={styles.field}>
          <label className={styles.label} htmlFor={dateId}>
            {t('txForm.date')}
          </label>
          <DateField
            id={dateId}
            className={styles.input}
            value={values.date}
            onChange={(date) => set({ date })}
            today={today}
            def={def}
            note={periodLine}
            strings={dateFieldStrings(t, locale, today)}
          />
          <div className={styles.quick}>
            {dateChoices(today).map((choice) => (
              <button
                key={choice.key}
                type="button"
                className={`${styles.chip} ${styles.small}`}
                aria-pressed={values.date === choice.date}
                onClick={() => set({ date: choice.date })}
              >
                {t(`txForm.${choice.key}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* The mockup's «Dettagli · Niente di impostato ›»: a native disclosure, open on a row that
          has a detail. Closed, it only hides its fields: their values stay in the draft. */}
      <details
        className={styles.details}
        open={detailsOpen}
        onToggle={(event) => setDetailsOpen(event.currentTarget.open)}
      >
        <summary className={styles.detailsSummary}>
          <span>{t('txForm.details')}</span>
          <span className={styles.detailsValue}>
            {detailsSummary}
            <Icon name="chevR" size={14} className={styles.detailsChevron} />
          </span>
        </summary>
        <div className={styles.detailsBody}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor={tagsId}>
              {t('transactions.tags')}
            </label>
            <div className={styles.tagBox}>
              {values.tagIds.map((id) => (
                <span className={styles.pill} key={id}>
                  #{tagName(id)}
                  <button
                    type="button"
                    className={styles.pillRemove}
                    aria-label={t('web.form.removeTag', { name: tagName(id) })}
                    onClick={() => set({ tagIds: values.tagIds.filter((tagId) => tagId !== id) })}
                  >
                    <Icon name="x" size={12} />
                  </button>
                </span>
              ))}
              <input
                id={tagsId}
                className={styles.tagInput}
                value={tagQuery}
                placeholder={t('txForm.tagsPlaceholder')}
                autoComplete="off"
                maxLength={40}
                onChange={(event) => setTagQuery(event.target.value)}
                onKeyDown={onTagKeyDown}
                onFocus={() => setTagsOpen(true)}
              />
            </div>
            {tagsOpen && (suggestions.length > 0 || creatable) ? (
              // A pick with the pointer keeps the focus in the field (`onMouseDown`), so typing goes on.
              <div className={styles.suggestions}>
                {suggestions.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    className={styles.chip}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => addTag(tag.id)}
                  >
                    #{tag.name}
                  </button>
                ))}
                {creatable ? (
                  <button
                    type="button"
                    className={styles.chip}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => createTag(tagQuery.trim())}
                  >
                    <Icon name="plus" size={14} />
                    {t('txForm.createTag', { name: tagQuery.trim() })}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <Switch
            label={t('txForm.exclude')}
            note={t('txForm.excludeNote')}
            checked={values.excludeFromTotals}
            onChange={(excludeFromTotals) => set({ excludeFromTotals })}
          />

          <div className={styles.repeat}>
            <div className={styles.repeatText}>
              <span>{t('txForm.repeat')}</span>
              <span className={styles.faintNote}>{t('web.form.repeatOnPhone')}</span>
            </div>
            <span className={styles.repeatValue}>
              {t(view.recurring ? 'web.form.repeatRecurring' : 'web.form.repeatNever')}
            </span>
          </div>
        </div>
      </details>

      {problem === null ? null : <Alert body={problem} />}

      <div className={styles.foot}>
        <span className={styles.hint}>{t('web.form.keyboardHint')}</span>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <div>
          <Button type="submit" busy={state.saving} busyLabel={t('common.loading')}>
            {t(view.mode === 'new' ? 'txForm.create' : 'txForm.save')}
          </Button>
        </div>
      </div>
    </form>
  );
}
