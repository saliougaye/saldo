'use client';

import { amountBufferToMinor, budgetDraftView, minorToAmountBuffer } from '@saldo/core';
import { formatMoneyWhole } from '@saldo/i18n/format';
import { budgetDraftMessages, budgetPaceCaption, nameList } from '@saldo/i18n/formText';
import type { IconName } from '@saldo/ui';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import type { inferRouterOutputs } from '@trpc/server';
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { useFinanceInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { budgetWriteErrors } from '../../../../src/features/budgets/writeErrors';
import { messageText } from '../../../../src/i18n/messageText';
import type { AppRouter } from '../../../../src/server/trpc/router';
import { Alert } from '../../../../src/ui/Alert';
import { Button } from '../../../../src/ui/Button';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { CategoryGrid } from '../../../../src/ui/form/CategoryGrid';
import { ChipGroup } from '../../../../src/ui/form/ChipGroup';
import { FormAmount } from '../../../../src/ui/form/FormAmount';
import { FormFrame } from '../../../../src/ui/form/FormFrame';
import formStyles from '../../../../src/ui/form/form.module.css';
import { LiveSummary } from '../../../../src/ui/form/LiveSummary';
import { Icon } from '../../../../src/ui/Icon';
import { paletteIndex } from '../../../../src/ui/IconBox';
import { ProgressBar } from '../../../../src/ui/ProgressBar';
import { Rich } from '../../../../src/ui/Rich';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from './budgets.module.css';
import { useBudgets } from './budgetsContext';
import { formInput } from './budgetsUrlState';
import type { BudgetsState } from './useBudgetsUrl';

type BudgetFormData = NonNullable<inferRouterOutputs<AppRouter>['budgets']['form']>;

function reasonOf(error: unknown): string | null {
  const reason = error instanceof TRPCClientError ? error.data?.reason : null;
  return typeof reason === 'string' ? reason : null;
}

/**
 * «Nuovo budget» and «Modifica budget» (§6.18 v2, D1): a category and a limit. The pace bar and the live box are
 * core `budgetDraftView`; the sentences are `@saldo/i18n/formText`. The other fields of a budget are the server's
 * (`budgetSaveFields`). An edit can delete the budget, with «Annulla» in the toast (D8).
 */
export function BudgetFormCard({ state }: { state: Exclude<BudgetsState, { kind: 'list' }> }) {
  const { t, closeForm } = useBudgets();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.budgets.form.queryOptions(formInput(state)));
  if (data === null) {
    return (
      <div className={styles.missing}>
        <EmptyState title={t('web.budgets.error_notFound')} />
        <Button type="button" variant="secondary" onClick={() => closeForm(null)}>
          {t('common.back')}
        </Button>
      </div>
    );
  }
  return <BudgetFormBody key={data.id ?? 'new'} data={data} />;
}

function BudgetFormBody({ data }: { data: BudgetFormData }) {
  const { t, plural, locale, currency, money, messages, openForm, closeForm, takeFocus } =
    useBudgets();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useFinanceInvalidation();
  const save = useMutation(trpc.budgets.save.mutationOptions());
  const remove = useMutation(trpc.budgets.delete.mutationOptions());
  const restore = useMutation(trpc.budgets.restore.mutationOptions());
  const heading = useRef<HTMLHeadingElement>(null);
  const editing = data.id !== null;
  const [categoryIds, setCategoryIds] = useState<string[]>(data.categoryIds);
  const [buffer, setBuffer] = useState(data.buffer);
  const [takenError, setTakenError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // The form opens in place of the list: its title takes the focus that the click asked for (WCAG 2.4.3).
  useLayoutEffect(() => {
    if (takeFocus()) heading.current?.focus();
  }, [takeFocus]);

  const tile = data.tiles.find((entry) => entry.id === categoryIds[0]);
  // An edit that keeps several categories names the budget, and reads their spend and limits together; one
  // category reads its own tile.
  const held = categoryIds === data.categoryIds && categoryIds.length > 1;
  const categoryName = categoryIds.length > 1 ? data.name : (tile?.name ?? data.name);
  const spent = categoryIds.length === 0 ? null : held ? data.heldSpent : (tile?.spent ?? 0);
  const limits = held ? data.heldLimits : (tile?.limits ?? null);
  const limit = amountBufferToMinor(buffer, data.minorDigits);
  const view = budgetDraftView({ spent, limit, range: data.range, today: data.today });
  const live = budgetDraftMessages(view, { t, money, category: categoryName });
  const ready = view.state !== 'noCategory' && view.state !== 'noLimit';
  const taken = data.tiles.filter((entry) => entry.taken);
  const takenLine = t('budgets.taken', { name: categoryName });
  const errors = budgetWriteErrors(messages.web.budgets, takenLine);
  const errorOf = (failure: unknown) => {
    const reason = reasonOf(failure);
    return reason !== null && reason in errors
      ? (errors[reason as keyof typeof errors] ?? errors.unexpected)
      : errors.unexpected;
  };

  const limitOptions =
    limits === null
      ? []
      : [
          {
            value: 'usual' as const,
            amount: limits.usual,
            // D20: the suggestions are whole units, and read so.
            label: t('budgets.usualChip', {
              amount: formatMoneyWhole(limits.usual, currency, locale),
            }),
          },
          ...(limits.less === null
            ? []
            : [
                {
                  value: 'less' as const,
                  amount: limits.less,
                  label: t('budgets.lessChip', {
                    amount: formatMoneyWhole(limits.less, currency, locale),
                  }),
                },
              ]),
        ];
  const chosenLimit = limitOptions.find((option) => option.amount === limit)?.value;

  const submit = async () => {
    setBusy(true);
    let id: string;
    try {
      ({ id } = await save.mutateAsync({
        id: data.id,
        categoryIds,
        buffer,
        ...(data.updatedAt === null ? {} : { expectedUpdatedAt: data.updatedAt }),
      }));
    } catch (failure) {
      setBusy(false);
      if (reasonOf(failure) === 'taken') setTakenError(true);
      else setError(errorOf(failure));
      return;
    }
    await invalidate();
    closeForm(id);
    // D9: no «Annulla» after a create or an edit.
    toast.show({
      message: editing
        ? t('transactions.changesSaved')
        : t('budgets.createdToast', { name: categoryName, amount: money(limit) }),
    });
  };

  const confirmDelete = async () => {
    if (data.id === null || data.updatedAt === null || deleteBusy) return;
    const id = data.id;
    setDeleteBusy(true);
    try {
      await remove.mutateAsync({ id, expectedUpdatedAt: data.updatedAt });
    } catch (failure) {
      setDeleteBusy(false);
      setDeleteError(errorOf(failure));
      return;
    }
    await invalidate();
    setDeleting(false);
    closeForm(null);
    toast.show({
      message: t('budgets.deletedToast', { name: data.name }),
      undo: {
        label: t('common.undo'),
        onUndo: () => {
          restore
            .mutateAsync({ id })
            .then(
              async () => {
                await invalidate();
                openForm({ kind: 'edit', id });
              },
              (failure: unknown) =>
                toast.show({
                  message: reasonOf(failure) === 'taken' ? takenLine : t('common.undoFailed'),
                }),
            )
            .catch(() => undefined);
        },
      },
    });
  };

  return (
    <>
      <FormFrame
        title={t(editing ? 'budgets.editBudget' : 'budgets.newBudget')}
        submitLabel={t(editing ? 'common.save' : 'common.create')}
        onSubmit={() => void submit()}
        onCancel={() => closeForm(data.id)}
        submitDisabled={!ready}
        busy={busy}
        headingRef={heading}
        strings={{
          close: t('common.close'),
          back: t('common.back'),
          cancel: t('common.cancel'),
          escHint: t('web.form.escHint'),
        }}
        {...(editing && data.updatedAt !== null
          ? {
              danger: (
                <button
                  type="button"
                  className={formStyles.dangerAction}
                  onClick={() => {
                    setDeleteError(null);
                    setDeleting(true);
                  }}
                >
                  <Icon name="trash" size={14} />
                  {t('budgets.deleteBudget')}
                </button>
              ),
            }
          : {})}
      >
        <div className={formStyles.field}>
          <span className={formStyles.label}>{t('txForm.category')}</span>
          <CategoryGrid
            label={t('txForm.category')}
            columns={3}
            categories={data.tiles.map((entry) => ({
              id: entry.id,
              name: entry.name,
              icon: entry.icon as IconName,
              colour: `var(--category-${paletteIndex(entry.colorIndex)})`,
              disabled: entry.taken,
              ...(entry.taken ? { note: t('budgets.hasBudget') } : {}),
            }))}
            selected={categoryIds.length === 1 ? (categoryIds[0] ?? null) : null}
            onSelect={(id) => {
              setCategoryIds([id]);
              setTakenError(false);
              setError(null);
            }}
          />
          {taken.length === 0 ? null : (
            <p className={formStyles.fieldNote}>
              {plural('budgets.takenNote', taken.length, {
                names: nameList(
                  taken.map((entry) => entry.name),
                  t,
                ),
              })}
            </p>
          )}
          {takenError ? <Alert body={takenLine} /> : null}
        </div>

        <div className={formStyles.field}>
          <FormAmount
            label={t('budgets.limitLabel')}
            buffer={buffer}
            onChange={(next) => {
              setBuffer(next);
              setError(null);
            }}
            sign=""
            minorDigits={data.minorDigits}
            decimalSeparator={data.decimalSeparator}
            symbol={data.symbol}
            symbolPosition={data.symbolPosition}
            placeholder={
              data.minorDigits === 0
                ? '0'
                : `0${data.decimalSeparator}${'0'.repeat(data.minorDigits)}`
            }
          />
          {limitOptions.length === 0 ? null : (
            <ChipGroup
              label={t('budgets.limitLabel')}
              options={limitOptions.map((option) => ({ value: option.value, label: option.label }))}
              selected={chosenLimit === undefined ? [] : [chosenLimit]}
              onToggle={(value) => {
                const option = limitOptions.find((entry) => entry.value === value);
                if (option === undefined) return;
                setBuffer(minorToAmountBuffer(option.amount, data.minorDigits));
                setError(null);
              }}
            />
          )}
        </div>

        {ready ? (
          // The bar in the category's colour (mockup `nuovo.html`); over the pace or the limit, the accent.
          <div
            className={formStyles.field}
            style={
              tile === undefined
                ? undefined
                : ({
                    '--bar-fill': `var(--category-${paletteIndex(tile.colorIndex)})`,
                  } as CSSProperties)
            }
          >
            <ProgressBar
              ratio={view.ratio}
              pace={view.pace}
              tone={view.state === 'inLine' ? 'normal' : 'over'}
            />
            <span className={formStyles.fieldNote}>{budgetPaceCaption(view, t)}</span>
          </div>
        ) : null}

        <LiveSummary>
          {live.map((message) => (
            <span key={message.key} className={styles.liveLine}>
              <Rich text={messageText(message, t, locale)} />
            </span>
          ))}
        </LiveSummary>

        {error === null ? null : <Alert body={error} />}
      </FormFrame>
      {editing ? (
        <ConfirmDialog
          open={deleting}
          onOpenChange={(next) => {
            if (deleteBusy) return;
            setDeleting(next);
          }}
          title={t('budgets.deleteTitle', { name: data.name })}
          body={t('budgets.deleteBody')}
          {...(deleteError === null ? {} : { error: deleteError })}
          confirmLabel={t('common.delete')}
          cancelLabel={t('common.cancel')}
          busy={deleteBusy}
          busyLabel={t('common.loading')}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
    </>
  );
}
