// apps/web/src/features/transactions/AddIsland.tsx
'use client';

import {
  type CurrencyCode,
  type LocalDate,
  type MinorDigits,
  NEUTRAL_COLOR_INDEX,
  type PeriodDef,
  payeeSuggestions,
  periodContaining,
} from '@saldo/core';
import {
  type AppLocale,
  formatDayMonth,
  formatMoney,
  formatMonthYear,
  weekdayLabels,
} from '@saldo/i18n/format';
import type { Translate } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useTRPC } from '../../client/trpc';
import { AddSheet } from '../../ui/composer/AddSheet';
import { Composer } from '../../ui/composer/Composer';
import type { ComposerProps, ComposerStrings } from '../../ui/composer/types';
import { paletteIndex } from '../../ui/IconBox';
import { useAddTransaction } from './useAddTransaction';
import { writeFailed } from './writeErrors';

function colour(colorIndex: number | null): string {
  return `var(--category-${paletteIndex(colorIndex ?? NEUTRAL_COLOR_INDEX)})`;
}

export interface AddIslandProps {
  t: Translate;
  locale: AppLocale;
  currency: CurrencyCode;
  minorDigits: MinorDigits;
  today: LocalDate;
  def: PeriodDef;
  /** The start date of the period on screen: the list that shows a new row at once. */
  period: LocalDate;
  /** «27 ott – 26 nov»: the period that holds a date. */
  rangeLabel: (start: LocalDate, end: LocalDate) => string;
  /** The text of the closed bar: «Aggiungi una spesa…», or Home's bar for a chosen day. */
  bar: string;
  /** The date a new row starts on. Absent: today. */
  presetDate: LocalDate | undefined;
  composerOpen: boolean;
  setComposerOpen: (open: boolean) => void;
  sheetOpen: boolean;
  setSheetOpen: (open: boolean) => void;
}

/**
 * The composer of Home and Transactions (docs/redesign.md 2.3): the bar over the list on the desktop, the add
 * sheet below 760 px. The page decides when it shows (not in a closed period) and what the bar says.
 */
export function AddIsland(props: AddIslandProps) {
  const { t, locale, currency, minorDigits, today, def, period, rangeLabel, bar, presetDate } =
    props;
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.transactions.composer.queryOptions());

  const periodLabel = useCallback(
    (date: LocalDate) => {
      const range = periodContaining(def, date);
      return rangeLabel(range.start, range.end);
    },
    [def, rangeLabel],
  );

  const add = useAddTransaction({
    period,
    data,
    def,
    today,
    minorDigits,
    periodLabel,
    strings: {
      created: t('transactions.created'),
      addedToPeriod: (range) => t('home.addedToPeriod', { range }),
      undo: t('common.undo'),
      failed: (reason) => writeFailed(t, reason),
    },
  });

  const strings = useMemo((): ComposerStrings => {
    const current = periodContaining(def, today).start;
    return {
      bar,
      amount: t('web.composer.amount'),
      expense: t('web.composer.expense'),
      income: t('web.composer.income'),
      switchToIncome: t('web.composer.switchToIncome'),
      switchToExpense: t('web.composer.switchToExpense'),
      where: t('web.composer.where'),
      whereShort: t('web.composer.whereShort'),
      category: t('web.composer.category'),
      account: t('web.composer.account'),
      tag: t('web.composer.tag'),
      note: t('web.composer.note'),
      notePlaceholder: t('web.composer.notePlaceholder'),
      add: t('web.composer.add'),
      cancel: t('web.composer.cancel'),
      today: t('txForm.today'),
      yesterday: t('txForm.yesterday'),
      previousMonth: t('calendar.previousMonth'),
      nextMonth: t('calendar.nextMonth'),
      periodLine: (date) =>
        t(
          periodContaining(def, date).start === current
            ? 'web.composer.currentPeriod'
            : 'web.composer.otherPeriod',
          { range: periodLabel(date) },
        ),
      newTagPlaceholder: t('web.composer.newTagPlaceholder'),
      createTag: (name) => t('web.composer.createTag', { name }),
      missing: {
        amount: t('txForm.missing_amount'),
        account: t('txForm.missing_account'),
        category: t('txForm.missing_category'),
      },
      shortDate: (date) => formatDayMonth(date, locale),
      monthTitle: (year, month) => formatMonthYear({ year, month }, locale),
      weekdays: weekdayLabels(locale, 'monday'),
    };
  }, [t, locale, def, today, bar, periodLabel]);

  const composer: ComposerProps = {
    today,
    def,
    currency,
    minorDigits,
    locale,
    accounts: data.accounts.map((account) => ({
      id: account.id,
      name: account.name,
      icon: account.icon as IconName,
      colour: colour(account.colorIndex),
      balanceLabel: formatMoney(account.balance, currency, locale),
    })),
    categories: data.categories.map((category) => ({
      id: category.id,
      name: category.name,
      icon: category.icon as IconName,
      colour: colour(category.colorIndex),
      kind: category.direction,
    })),
    tags: data.tags,
    defaultAccountId: data.defaultAccountId,
    presetDate,
    suggest: (query) => payeeSuggestions(data.history, query),
    recent: data.recent,
    onCreateTag: add.createTag,
    onSubmit: add.submit,
    strings,
  };

  return (
    <>
      <Composer {...composer} open={props.composerOpen} onOpenChange={props.setComposerOpen} />
      <AddSheet {...composer} open={props.sheetOpen} onOpenChange={props.setSheetOpen} />
    </>
  );
}
