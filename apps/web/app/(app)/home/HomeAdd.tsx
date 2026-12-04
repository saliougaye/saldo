// apps/web/app/(app)/home/HomeAdd.tsx
'use client';

import {
  type LocalDate,
  NEUTRAL_COLOR_INDEX,
  payeeSuggestions,
  periodContaining,
} from '@saldo/core';
import { formatDayMonth, formatMoney, formatMonthYear, weekdayLabels } from '@saldo/i18n/format';
import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { useAddTransaction } from '../../../src/features/transactions/useAddTransaction';
import { AddSheet } from '../../../src/ui/composer/AddSheet';
import { Composer } from '../../../src/ui/composer/Composer';
import type { ComposerProps, ComposerStrings } from '../../../src/ui/composer/types';
import { paletteIndex } from '../../../src/ui/IconBox';
import { useHome } from './homeContext';

/** The reasons of `WriteFailed` that have their own sentence in `web.form`. */
const KNOWN_REASONS = new Set(['invalid', 'notFound', 'closedGoal', 'conflict']);

function colour(colorIndex: number | null): string {
  return `var(--category-${paletteIndex(colorIndex ?? NEUTRAL_COLOR_INDEX)})`;
}

/**
 * The composer of Home (docs/redesign.md 2.3 and 3.1): the bar over the list on the desktop, the add sheet
 * below 760 px. A closed period has neither. The chosen day of the calendar presets the date.
 */
export function HomeAdd() {
  const env = useHome();
  const {
    t,
    locale,
    currency,
    minorDigits,
    today,
    def,
    period,
    input,
    selectedDay,
    dayName,
    rangeLabel,
  } = env;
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
    period: input.period,
    data,
    def,
    today,
    minorDigits,
    periodLabel,
    strings: {
      created: t('transactions.created'),
      addedToPeriod: (range) => t('home.addedToPeriod', { range }),
      undo: t('common.undo'),
      failed: (reason) =>
        t(
          reason !== null && KNOWN_REASONS.has(reason)
            ? `web.form.error_${reason}`
            : 'web.form.error_unexpected',
        ),
    },
  });

  const pastDay = selectedDay !== null && selectedDay < today;
  const strings = useMemo((): ComposerStrings => {
    const current = periodContaining(def, today).start;
    return {
      bar:
        pastDay && selectedDay !== null
          ? t('home.barForDay', { day: dayName(selectedDay) })
          : t('web.composer.bar'),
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
  }, [t, locale, def, today, pastDay, selectedDay, dayName, periodLabel]);

  if (!period.isCurrent) return null;

  const props: ComposerProps = {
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
    presetDate: selectedDay !== null && selectedDay <= today ? selectedDay : undefined,
    suggest: (query) => payeeSuggestions(data.history, query),
    recent: data.recent,
    onCreateTag: add.createTag,
    onSubmit: add.submit,
    strings,
  };

  return (
    <>
      <Composer {...props} open={env.composerOpen} onOpenChange={env.setComposerOpen} />
      <AddSheet {...props} open={env.sheetOpen} onOpenChange={env.setSheetOpen} />
    </>
  );
}
