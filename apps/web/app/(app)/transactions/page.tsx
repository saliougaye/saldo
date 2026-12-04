// apps/web/app/(app)/transactions/page.tsx
import { getCurrency, shiftPeriod } from '@saldo/core';
import { catalogs } from '@saldo/i18n';
import { formatPeriodRange } from '@saldo/i18n/format';
import { periodSteps } from '../../../src/features/period/periodParams';
import type { FormPrefill } from '../../../src/features/transactions/formView';
import { filtersFromSearch } from '../../../src/features/transactions/listParams';
import { NEW_PARAM, SELECTION_PARAM } from '../../../src/features/transactions/panelState';
import { transactionsMessages } from '../../../src/i18n/transactionsMessages';
import { readFrame } from '../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../src/server/trpc/server';
import { TransactionsView } from './TransactionsView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PATH = '/transactions';

/** What a link to `?new` may fill in (goals: «Metti da parte», «Preleva», «Registra la spesa»). */
const PREFILL_KEYS = ['from', 'to', 'description', 'closeGoal', 'amount'] as const;

function prefillOf(params: Record<string, string | undefined>): FormPrefill {
  const prefill: FormPrefill = {};
  for (const key of PREFILL_KEYS) {
    const value = params[key];
    if (value !== undefined) prefill[key] = value;
  }
  return prefill;
}

/**
 * Transactions (docs/redesign.md 3.2): the server draws the frame and starts the queries; the island filters
 * the rows of the period in the browser (tRPC spec §04). `?t=` opens a row's edit form, `?new` the full form.
 */
export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const frame = await readFrame(searchParams);
  const { period, def, today, locale, currency, params } = frame;
  const input = { period: period.range.start };
  prefetch(trpc.transactions.byPeriod.queryOptions(input));
  prefetch(trpc.transactions.facets.queryOptions());
  prefetch(trpc.transactions.composer.queryOptions());
  const creating = params[NEW_PARAM] !== undefined;
  const newPrefill = creating ? prefillOf(params) : null;
  if (newPrefill !== null) {
    prefetch(trpc.transactions.form.queryOptions({ id: null, prefill: newPrefill }));
  }
  const openId = creating ? null : (params[SELECTION_PARAM] ?? null);
  if (openId !== null) prefetch(trpc.transactions.form.queryOptions({ id: openId }));
  const steps = periodSteps(def, period.range, today, PATH);
  return (
    <HydrateClient>
      <TransactionsView
        // A new period starts with its own filters and no open row.
        key={period.range.start}
        period={{
          start: period.range.start,
          end: period.range.end,
          isCurrent: period.isCurrent,
          elapsed: period.elapsed,
          length: period.length,
        }}
        periodLabel={formatPeriodRange(period.range, locale, today)}
        neighbours={{
          previous: shiftPeriod(def, period.range, -1),
          next: steps.next === null ? null : shiftPeriod(def, period.range, 1),
        }}
        today={today}
        def={def}
        currency={currency}
        locale={locale}
        minorDigits={getCurrency(currency).minorDigits}
        messages={transactionsMessages(catalogs[locale])}
        initialFilters={filtersFromSearch(params)}
        initialOpenId={openId}
        newPrefill={newPrefill}
      />
    </HydrateClient>
  );
}
