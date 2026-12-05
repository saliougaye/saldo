'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useFinanceInvalidation } from '../../../src/client/invalidate';
import { useTRPC } from '../../../src/client/trpc';
import { EmptyState } from '../../../src/ui/EmptyState';
import { AccountForm } from './AccountForm';
import { ArchiveAccount } from './ArchiveAccount';
import styles from './accounts.module.css';
import { useAccounts, useDetailHeading } from './accountsContext';

/**
 * «Nuovo conto» and «Modifica conto» in the right card (`?new`, `?new&type=`, `?a=<id>&edit`). The form stays as
 * before 3.4 (plan 3.5 changes it): a save refreshes the queries and opens the saved account.
 */
export function FormCard({ id, type }: { id: string | null; type: string | null }) {
  const { t, locale, currency, url, messages, focus } = useAccounts();
  const heading = useDetailHeading();
  const trpc = useTRPC();
  const invalidate = useFinanceInvalidation();
  const headingId = useId();
  const { data } = useSuspenseQuery(
    trpc.accounts.form.queryOptions(type === null ? { id } : { id, type }),
  );
  if (data === null) return <EmptyState title={t('web.accounts.error_notFound')} />;
  const title = id === null ? t('accounts.newAccount') : t('accounts.editAccount');
  return (
    <section className={styles.detail} aria-labelledby={headingId}>
      <h2 className={styles.formTitle} id={headingId} ref={heading} tabIndex={-1}>
        {title}
      </h2>
      <AccountForm
        view={data.view}
        locale={locale}
        currency={currency}
        decimalSeparator={data.decimalSeparator}
        symbol={data.symbol}
        symbolPosition={data.symbolPosition}
        messages={messages}
        onClose={() => {
          focus.requestDetail();
          url.select(id === null ? null : { kind: 'account', id, view: 'detail' });
        }}
        onSaved={async (saved) => {
          await invalidate();
          focus.requestDetail();
          url.select({ kind: 'account', id: saved, view: 'detail' });
        }}
        archive={
          data.canArchive && data.view.id !== null ? (
            <ArchiveAccount
              id={data.view.id}
              name={data.view.name}
              updatedAt={data.view.updatedAt ?? ''}
              label={t('common.archive')}
            />
          ) : undefined
        }
      />
    </section>
  );
}
