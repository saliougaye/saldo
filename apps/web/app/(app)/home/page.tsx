// apps/web/app/(app)/home/page.tsx
import { getCurrency, shiftPeriod } from '@saldo/core';
import { catalogs } from '@saldo/i18n';
import { formatPeriodRange } from '@saldo/i18n/format';
import { periodSteps } from '../../../src/features/period/periodParams';
import { homeMessages } from '../../../src/i18n/homeMessages';
import { readFrame } from '../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../src/server/trpc/server';
import { HomeView } from './HomeView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Home (docs/redesign.md 3.1): the server draws the frame and starts the queries; the islands show the data,
 * one section at a time (tRPC spec §04).
 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const frame = await readFrame(searchParams);
  const { period, def, today, locale, currency } = frame;
  const input = { period: period.range.start };
  prefetch(trpc.home.remaining.queryOptions(input));
  prefetch(trpc.home.calendar.queryOptions(input));
  prefetch(trpc.home.budgets.queryOptions(input));
  prefetch(trpc.home.upcoming.queryOptions(input));
  prefetch(trpc.home.gettingStarted.queryOptions());
  prefetch(trpc.transactions.byPeriod.queryOptions(input));
  prefetch(trpc.transactions.composer.queryOptions());
  const steps = periodSteps(def, period.range, today, '/home');
  const next = shiftPeriod(def, period.range, 1);
  return (
    <HydrateClient>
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
        minorDigits={getCurrency(currency).minorDigits}
        messages={homeMessages(catalogs[locale])}
      />
    </HydrateClient>
  );
}
