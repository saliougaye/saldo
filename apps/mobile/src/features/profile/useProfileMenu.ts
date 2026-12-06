import { categoryListView, recurrenceListView, tagListView } from '@saldo/core';
import { LANGUAGE_NAMES } from '@saldo/i18n';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useBudgetsQuery,
  useCategoriesQuery,
  useRecurrencesQuery,
  useSettings,
  useTagsQuery,
} from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { useGoalViews } from '../goals/useGoalViews';
import { usePeriod } from '../period/PeriodProvider';

export interface ProfileMenu {
  categories: number;
  tags: number;
  budgets: number;
  /** The live series (`recurrenceListView(...).activeCount`): the count and the hint «{n} attive». */
  recurrences: number;
  /** The open goals: the ones that the Obiettivi page lists above «Chiusi». */
  goals: number;
  /** «Italiano · Sistema · EUR». */
  preferencesHint: string;
}

/** Profilo (redesign 3.6, F2): the counts of «Organizza» and the hint of «Preferenze». */
export function useProfileMenu(): ProfileMenu {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const settings = useSettings();
  const { today } = usePeriod();
  const { rows: categories } = useCategoriesQuery();
  const { rows: tags } = useTagsQuery();
  const { rows: budgets } = useBudgetsQuery();
  const { rows: recurrences } = useRecurrencesQuery();
  const { views: goals } = useGoalViews();
  return useMemo(() => {
    // A row count does not depend on transactions (F6).
    const list = categoryListView({ categories, transactions: [], recurrences: [], budgets });
    const rows = [...list.expense, ...list.income];
    const language = settings?.language ?? 'system';
    return {
      categories: rows.reduce((sum, row) => sum + 1 + row.children.length, 0),
      tags: tagListView(tags, []).length,
      budgets: budgets.length,
      recurrences: recurrenceListView(recurrences, today).activeCount,
      goals: goals.length,
      preferencesHint: [
        LANGUAGE_NAMES[language === 'system' ? locale : language],
        t(`profile.${settings?.theme ?? 'system'}`),
        settings?.currency ?? 'EUR',
      ].join(' · '),
    };
  }, [categories, tags, budgets, recurrences, goals, today, settings, locale, t]);
}
