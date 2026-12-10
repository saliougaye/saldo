'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import type { FormPrefill } from '../../../src/features/transactions/formView';
import { periodLine } from '../../../src/i18n/dateFieldStrings';
import { AsyncSection } from '../../../src/ui/AsyncSection';
import { Panel } from '../../../src/ui/Panel';
import { TransactionForm } from './TransactionForm';
import styles from './transactions.module.css';
import { useTransactions } from './transactionsContext';

/** `?new` and what its links fill in (goals: «Metti da parte», «Preleva», «Registra la spesa»). */
const NEW_PARAMS = ['new', 'from', 'to', 'description', 'closeGoal', 'amount', 'date', 'kind'];

/** The current URL without `?new` and its prefill: where the dialog closes to. */
function closedHref(): string {
  const url = new URL(window.location.href);
  for (const key of NEW_PARAMS) url.searchParams.delete(key);
  const query = url.searchParams.toString();
  return query === '' ? url.pathname : `${url.pathname}?${query}`;
}

/**
 * «Nuova transazione» (decision 8): `?new` opens the full form in the dialog, as before the redesign. The
 * top bar's button, the palette and the goals link here; on this page they open it in place. Closing it
 * takes `new` and the prefill out of the URL; a save closes it, and the list refetches with the new row.
 */
export function NewTransactionDialog({
  prefill,
  onClose,
}: {
  prefill: FormPrefill;
  onClose: () => void;
}) {
  const { t } = useTransactions();
  const close = useCallback(() => {
    window.history.replaceState(null, '', closedHref());
    onClose();
    return true;
  }, [onClose]);
  // The ✕ is a link for a modified click: it names the page without the dialog. The server has no
  // `window`, so the first render uses the bare path and the effect puts in the period and the filters.
  const [href, setHref] = useState('/transactions');
  useEffect(() => setHref(closedHref()), []);
  return (
    <Panel
      title={t('txForm.newTitle')}
      closeHref={href}
      closeLabel={t('common.close')}
      onClose={close}
      bare
      form
    >
      <AsyncSection
        skeleton={<div className={styles.editorSkeleton} aria-hidden="true" />}
        strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
      >
        <NewForm prefill={prefill} onClose={close} />
      </AsyncSection>
    </Panel>
  );
}

function NewForm({ prefill, onClose }: { prefill: FormPrefill; onClose: () => void }) {
  const { t, locale, currency, def, today, rangeLabel } = useTransactions();
  const trpc = useTRPC();
  const router = useRouter();
  const { data } = useSuspenseQuery(trpc.transactions.form.queryOptions({ id: null, prefill }));
  if (data === null) return null;
  // The expense that closes a goal ends on Conti, where the goal has just left the list.
  const closesGoal = data.closeGoalId !== null;
  return (
    <TransactionForm
      view={data}
      t={t}
      locale={locale}
      currency={currency}
      def={def}
      periodLine={periodLine(t, def, today, rangeLabel)}
      onCancel={onClose}
      onSaved={closesGoal ? () => router.push('/accounts') : onClose}
    />
  );
}
