'use client';

import { shiftPeriod } from '@saldo/core';
import { formatPeriodRange } from '@saldo/i18n/format';
import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { useFrame } from '../../../src/client/frame';
import { useTRPC } from '../../../src/client/trpc';
import {
  PERIOD_PARAM,
  periodFromParam,
  periodSteps,
} from '../../../src/features/period/periodParams';
import type { HomeMessages } from '../../../src/i18n/homeMessages';
import { BrowserSections } from '../../../src/ui/AsyncSection';
import { HomeView, prefetchPeriod } from './HomeView';

/**
 * Home's frame, drawn in the browser (spec 2026-12-07): the seed of the layout and `?p=` give the period, so a
 * click on ‹ › or on the tab sends no request for the page. The sections read their data in the browser only.
 */
export function HomeRoute({ messages }: { messages: HomeMessages }) {
  const { def, today, locale, currency, minorDigits } = useFrame();
  const search = useSearchParams();
  const period = periodFromParam(def, today, search.get(PERIOD_PARAM) ?? undefined);
  const steps = periodSteps(def, period.range, today, '/home');
  const next = shiftPeriod(def, period.range, 1);
  const trpc = useTRPC();
  const client = useQueryClient();
  const start = period.range.start;
  // The sections are nested: each one starts its query when it mounts. Start them all at once, as the server
  // prefetch did (spec 2026-12-07 §04). A query that a section has started already is not sent again.
  useEffect(() => {
    prefetchPeriod(trpc, client, start);
    void client.prefetchQuery(trpc.home.gettingStarted.queryOptions());
    void client.prefetchQuery(trpc.transactions.composer.queryOptions());
  }, [trpc, client, start]);
  return (
    <BrowserSections>
      <HomeView
        // A new period starts with no chosen day and a closed composer.
        key={period.range.start}
        period={{
          start: period.range.start,
          end: period.range.end,
          isCurrent: period.isCurrent,
          elapsed: period.elapsed,
          length: period.length,
        }}
        periodLabel={formatPeriodRange(period.range, locale, today)}
        steps={steps}
        neighbours={{
          previous: shiftPeriod(def, period.range, -1).start,
          next: steps.next === null ? null : next.start,
        }}
        today={today}
        def={def}
        currency={currency}
        locale={locale}
        minorDigits={minorDigits}
        messages={messages}
      />
    </BrowserSections>
  );
}
