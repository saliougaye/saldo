import { amountBufferToMinor, getCurrency } from '@saldo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../src/components/Toast';
import { useRepositories } from '../../src/db/DatabaseProvider';
import { useBudgets, useCategories, useSettings } from '../../src/db/hooks';
import {
  BudgetForm,
  type BudgetFormValues,
  emptyBudgetForm,
} from '../../src/features/budgets/BudgetForm';

/** `?category=` opens the form on that category: «Imposta» beside a suggestion of Home's «Nessun budget». */
export default function NewBudget() {
  const router = useRouter();
  const { t } = useTranslation();
  const toast = useToast();
  const repos = useRepositories();
  const settings = useSettings();
  const categories = useCategories();
  const budgets = useBudgets();
  const { minorDigits } = getCurrency(settings?.currency ?? 'EUR');
  const { category } = useLocalSearchParams<{ category?: string }>();
  const [values, setValues] = useState<BudgetFormValues>(() =>
    category === undefined ? emptyBudgetForm() : { ...emptyBudgetForm(), categoryIds: [category] },
  );

  return (
    <BudgetForm
      values={values}
      onChange={setValues}
      mode="new"
      onSubmit={(name) => {
        const first = categories.find((category) => category.id === values.categoryIds[0]);
        repos.budgets.create({
          name,
          categoryIds: values.categoryIds,
          amount: amountBufferToMinor(values.buffer, minorDigits),
          period: values.period,
          alertThreshold: values.alertThreshold,
          rollover: values.period === 'period' ? values.rollover : false,
          icon: values.icon ?? first?.icon ?? 'target',
          sortOrder: budgets.length,
        });
        toast.show(t('budgets.created'));
        router.back();
      }}
    />
  );
}
