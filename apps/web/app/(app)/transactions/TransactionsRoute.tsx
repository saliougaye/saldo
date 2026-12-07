'use client';

import { shiftPeriod } from '@saldo/core';
import { formatPeriodRange } from '@saldo/i18n/format';
import { useSearchParams } from 'next/navigation';
import { useFrame } from '../../../src/client/frame';
import { searchRecord } from '../../../src/client/searchRecord';
import {
  PERIOD_PARAM,
  periodFromParam,
  periodSteps,
} from '../../../src/features/period/periodParams';
import type { FormPrefill } from '../../../src/features/transactions/formView';
import {
  filtersFromSearch,
  NEW_PARAM,
  SELECTION_PARAM,
} from '../../../src/features/transactions/listParams';
import type { TransactionsMessages } from '../../../src/i18n/transactionsMessages';
import { BrowserSections } from '../../../src/ui/AsyncSection';
import { TransactionsView } from './TransactionsView';

const PATH = '/transactions';

/** What a link to `?new` may fill in (goals: «Metti da parte», «Preleva», «Registra la spesa»). */
const PREFILL_KEYS = ['from', 'to', 'description', 'closeGoal', 'amount', 'date', 'kind'] as const;

function prefillOf(params: Record<string, string | undefined>): FormPrefill {
  const prefill: FormPrefill = {};
  for (const key of PREFILL_KEYS) {
    const value = params[key];
    if (value !== undefined) prefill[key] = value;
  }
  return prefill;
}

/**
 * Transactions' frame, drawn in the browser (spec 2026-12-07). `?t=` opens a row's edit form, `?new` the full
 * form; the view reads both once, when it mounts.
 */
export function TransactionsRoute({ messages }: { messages: TransactionsMessages }) {
  const { def, today, locale, currency, minorDigits } = useFrame();
  const params = searchRecord(useSearchParams());
  const period = periodFromParam(def, today, params[PERIOD_PARAM]);
  const creating = params[NEW_PARAM] !== undefined;
  const steps = periodSteps(def, period.range, today, PATH);
  return (
    <BrowserSections>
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
        minorDigits={minorDigits}
        messages={messages}
        initialFilters={filtersFromSearch(params)}
        initialOpenId={creating ? null : (params[SELECTION_PARAM] ?? null)}
        newPrefill={creating ? prefillOf(params) : null}
      />
    </BrowserSections>
  );
}
