import {
  amountBufferToMinor,
  type Budget,
  budgetDraftSpent,
  budgetDraftView,
  budgetRange,
  budgetUsualChoices,
  type Category,
  getCurrency,
  minorToAmountBuffer,
  periodContaining,
  periodHistory,
  previousPeriods,
  spendingByCategory,
  takenCategoryIds,
} from '@saldo/core';
import { budgetDraftMessages, budgetPaceCaption, nameList } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountInput } from '../../components/AmountInput';
import { SecondaryButton } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorNote } from '../../components/ErrorNote';
import {
  CategoryGrid,
  ChipGroup,
  FormField,
  LiveSummary,
  RichLine,
  SheetRoute,
} from '../../components/form';
import { ProgressBar } from '../../components/ProgressBar';
import { useToast } from '../../components/Toast';
import { deleteBudget, restoreBudget, saveBudgetForm } from '../../db/budgetService';
import { db } from '../../db/client';
import { useRepositories } from '../../db/DatabaseProvider';
import { useSettings, useTransactionsInRange } from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { useLeaveGone } from '../../navigation/leave';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { InfoButton } from '../guide/InfoButton';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { usePeriod } from '../period/PeriodProvider';

/** The periods that «Il solito» reads (§6.18): the median of the last six. */
const HISTORY_CYCLES = 6;

export interface BudgetSheetProps {
  /** The budget of an edit; null for a new one. */
  budget: Budget | null;
  categories: readonly Category[];
  budgets: readonly Budget[];
  /** `?category=` of Home's «Imposta»: used only when it is a free, live top-level expense category. */
  startCategory: string | null;
  onDone: () => void;
}

/**
 * The budget sheet of redesign v2 (docs/redesign.md 3.5, D1, mockup `f-bud`): the category, the limit with «Il
 * solito», the pace bar and the live box. The other stored fields come from core `budgetSaveFields`. An edit offers
 * «Elimina budget», with «Annulla» in its toast (D8).
 */
export function BudgetSheet({
  budget,
  categories,
  budgets,
  startCategory,
  onDone,
}: BudgetSheetProps) {
  const theme = useTheme();
  const router = useRouter();
  const leaveGone = useLeaveGone();
  const { t } = useTranslation();
  const toast = useToast();
  const locale = useAppLocale();
  const repos = useRepositories();
  const settings = useSettings();
  const { today, def } = usePeriod();
  const { format } = useHiddenMoney();
  const currency = settings?.currency ?? 'EUR';
  const { minorDigits } = getCurrency(currency);
  const money = (minor: number) => format(minor, currency, locale);

  const taken = useMemo(
    () => takenCategoryIds(budgets, categories, budget?.id ?? null),
    [budgets, categories, budget],
  );
  // Live top-level expense categories, and the archived ones that the budget holds.
  const tiles = categories.filter(
    (category) =>
      category.direction === 'expense' &&
      category.parentId === null &&
      (category.archivedAt === null || budget?.categoryIds.includes(category.id) === true),
  );

  const [categoryIds, setCategoryIds] = useState<string[]>(() => {
    if (budget !== null) return [...budget.categoryIds];
    const free = tiles.find(
      (category) =>
        category.id === startCategory && category.archivedAt === null && !taken.has(category.id),
    );
    return free === undefined ? [] : [free.id];
  });
  const [buffer, setBuffer] = useState(() =>
    budget === null ? '' : minorToAmountBuffer(budget.amount, minorDigits),
  );
  const [failed, setFailed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const limit = amountBufferToMinor(buffer, minorDigits);

  // The current period, whatever period the screens behind show: the pace is today's.
  const current = useMemo(() => periodContaining(def, today), [def, today]);
  const range = budgetRange(budget?.period ?? 'period', current, today);
  const historyStart = previousPeriods(def, current, HISTORY_CYCLES).at(-1)?.start ?? current.start;
  const rows = useTransactionsInRange(
    historyStart < range.start ? historyStart : range.start,
    current.end > range.end ? current.end : range.end,
  );

  // «Il solito» of the categories the sheet holds: the whole set of an old budget, or the one tile picked.
  const history = useMemo(
    () =>
      periodHistory(rows, def, current, HISTORY_CYCLES).map((entry) =>
        spendingByCategory(entry.txs, entry.period, today),
      ),
    [rows, def, current, today],
  );
  const usual = budgetUsualChoices({ history, categoryIds, categories, minorDigits });

  const spent =
    categoryIds.length === 0
      ? null
      : budgetDraftSpent({ categoryIds, categories, transactions: rows, range, today });
  const view = budgetDraftView({ spent, limit, range, today });
  const namesOf = (ids: readonly string[]) =>
    nameList(
      ids.flatMap((id) => categories.find((category) => category.id === id)?.name ?? []),
      t,
    );
  // A budget saved with several categories (or a subcategory) has no tile of its own: no tile is selected, the
  // names say what it holds, and a tap on a tile replaces the set with that one category.
  const heldIsTile = categoryIds.length === 1 && tiles.some((tile) => tile.id === categoryIds[0]);
  const live = budgetDraftMessages(view, { t, money, category: namesOf(categoryIds) });
  const takenTiles = tiles.filter(
    (category) => taken.has(category.id) && !categoryIds.includes(category.id),
  );
  const ready = categoryIds.length > 0 && limit > 0;
  // The bar takes the colour of the budget's (first) category.
  const first = categories.find((category) => category.id === categoryIds[0]);
  const colour = first === undefined ? undefined : theme.categoryColor(first.colorIndex);

  const limitChips =
    usual === null
      ? []
      : [
          { value: 'usual', amount: usual.usual, key: 'budgets.usualChip' },
          ...(usual.less === null
            ? []
            : [{ value: 'less', amount: usual.less, key: 'budgets.lessChip' }]),
        ];

  const submit = () => {
    if (!ready) return;
    let saved: Budget;
    try {
      saved = saveBudgetForm(db, repos, {
        id: budget?.id ?? null,
        categoryIds,
        limit,
        conjunction: t('common.and'),
      });
    } catch {
      // Another budget took the category since the sheet opened (§5.8), or the budget is gone.
      setFailed(true);
      return;
    }
    toast.show(
      budget === null
        ? t('budgets.createdToast', { name: saved.name, amount: money(saved.amount) })
        : t('transactions.changesSaved'),
    );
    onDone();
  };

  const remove = (target: Budget) => {
    setConfirmDelete(false);
    deleteBudget(repos, target.id);
    toast.show(t('budgets.deletedToast', { name: target.name }), {
      label: t('common.undo'),
      onPress: () => {
        const result = restoreBudget(repos, target.id, Date.now());
        if (result.ok) return;
        toast.show(
          result.reason === 'taken'
            ? t('budgets.taken', { name: target.name })
            : t('common.undoFailed'),
        );
      },
    });
    leaveGone({ kind: 'budget', ids: [target.id] });
  };

  return (
    <SheetRoute
      title={budget === null ? t('budgets.newBudget') : t('budgets.editBudget')}
      titleAccessory={<InfoButton concept="budgets" />}
      cancelLabel={t('common.cancel')}
      submitLabel={budget === null ? t('common.create') : t('common.save')}
      onCancel={() => router.back()}
      onSubmit={submit}
      submitDisabled={!ready}
      submitTestID="budget-save"
    >
      {failed ? <ErrorNote message={t('common.retry')} /> : null}

      <FormField label={t('txForm.category')}>
        <CategoryGrid
          categories={tiles.map((category) => {
            const blocked = taken.has(category.id) && !categoryIds.includes(category.id);
            return {
              id: category.id,
              name: category.name,
              icon: category.icon as IconName,
              colour: theme.categoryColor(category.colorIndex),
              disabled: blocked,
              // The mockup names the taken categories once, under the grid, not on each tile: «Ha già un budget»
              // cut the names (nuovo G11). The tile is faint and disabled.
              testID: `budget-category-${category.id}`,
            };
          })}
          selected={heldIsTile ? (categoryIds[0] ?? null) : null}
          onSelect={(id) => setCategoryIds([id])}
        />
        {heldIsTile || categoryIds.length === 0 ? null : (
          <Text size="footnote" weight="medium" testID="budget-held-categories">
            {namesOf(categoryIds)}
          </Text>
        )}
        {takenTiles.length === 0 ? null : (
          <Text size="figureNote" color="textMuted">
            {t('budgets.takenNote', {
              count: takenTiles.length,
              names: namesOf(takenTiles.map((category) => category.id)),
            })}
          </Text>
        )}
      </FormField>

      <FormField label={t('budgets.limitLabel')}>
        <AmountInput
          testID="budget-limit"
          buffer={buffer}
          onChange={setBuffer}
          currency={currency}
          locale={locale}
          label={t('budgets.limitLabel')}
          doneLabel={t('common.done')}
        />
        {limitChips.length === 0 ? null : (
          <ChipGroup
            options={limitChips.map((chip) => ({
              value: chip.value,
              label: t(chip.key, { amount: money(chip.amount) }),
            }))}
            selected={limitChips.filter((chip) => chip.amount === limit).map((chip) => chip.value)}
            onToggle={(value) => {
              const chip = limitChips.find((candidate) => candidate.value === value);
              if (chip !== undefined) setBuffer(minorToAmountBuffer(chip.amount, minorDigits));
            }}
          />
        )}
      </FormField>

      {/* Only with a category and a limit (mockup `f-bud`): before them the bar has nothing to measure. */}
      {ready ? (
        <View style={{ gap: 6 }}>
          <ProgressBar
            ratio={view.ratio}
            pace={view.pace}
            overPace={view.state === 'overPace' || view.state === 'overLimit'}
            fillColor={colour}
          />
          <Text size="figureNote" color="textMuted">
            {budgetPaceCaption(view, t)}
          </Text>
        </View>
      ) : null}

      <LiveSummary>
        {live.map((message, index) => (
          <Fragment key={message.key}>
            {index === 0 ? null : '\n'}
            <RichLine message={message} />
          </Fragment>
        ))}
      </LiveSummary>

      {budget === null ? null : (
        <>
          <SecondaryButton
            testID="budget-delete"
            label={t('budgets.deleteBudget')}
            onPress={() => setConfirmDelete(true)}
          />
          <ConfirmDialog
            visible={confirmDelete}
            title={t('budgets.deleteTitle', { name: budget.name })}
            body={t('budgets.deleteBody')}
            confirmLabel={t('common.delete')}
            cancelLabel={t('common.cancel')}
            confirmTestID="budget-delete-confirm"
            onConfirm={() => remove(budget)}
            onCancel={() => setConfirmDelete(false)}
          />
        </>
      )}
    </SheetRoute>
  );
}
