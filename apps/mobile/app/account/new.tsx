import {
  ACCOUNT_TYPES,
  type AccountFormValues,
  amountBufferToMinor,
  emptyAccountForm,
  getCurrency,
} from '@saldo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useRepositories } from '../../src/db/DatabaseProvider';
import { useAccounts, useSettings } from '../../src/db/hooks';
import { AccountForm } from '../../src/features/accounts/AccountForm';

export default function NewAccount() {
  const router = useRouter();
  const repos = useRepositories();
  const settings = useSettings();
  const accounts = useAccounts();
  const { minorDigits } = getCurrency(settings?.currency ?? 'EUR');
  // A tile of «Che conto vuoi aggiungere?» (redesign 3.4) opens the form on its type. Read once.
  const { type } = useLocalSearchParams<{ type?: string }>();
  const [values, setValues] = useState<AccountFormValues>(() => {
    const picked = ACCOUNT_TYPES.find((candidate) => candidate === type);
    return picked === undefined ? emptyAccountForm() : { ...emptyAccountForm(), type: picked };
  });

  return (
    <AccountForm
      values={values}
      onChange={setValues}
      mode="new"
      accounts={accounts}
      onSubmit={() => {
        repos.accounts.create({
          name: values.name.trim(),
          type: values.type,
          institution: values.institution.trim().length > 0 ? values.institution.trim() : null,
          // A new account has no transactions, so the typed balance *is* the opening balance.
          openingBalance: amountBufferToMinor(values.buffer, minorDigits),
          includeInSpendable: values.includeInSpendable,
          colorIndex: values.colorIndex,
          icon: values.icon,
          creditCloseDay: values.type === 'credit_card' ? values.creditCloseDay : null,
          creditChargeDay: values.type === 'credit_card' ? values.creditChargeDay : null,
          creditPaymentAccountId:
            values.type === 'credit_card' ? values.creditPaymentAccountId : null,
          archivedAt: null,
          sortOrder: accounts.length,
        });
        router.back();
      }}
    />
  );
}
