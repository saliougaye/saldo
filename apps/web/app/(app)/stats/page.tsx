// apps/web/app/(app)/stats/page.tsx
import { getCurrency, periodContaining, shiftPeriod } from '@saldo/core';
import { catalogs } from '@saldo/i18n';
import { formatPeriodRange } from '@saldo/i18n/format';
import { PERIOD_PARAM, periodFromParam } from '../../../src/features/period/periodParams';
import { navigatorReach } from '../../../src/features/stats/statsSections';
import { statsMessages } from '../../../src/i18n/statsMessages';
import { requireWebUser } from '../../../src/server/auth/currentUser';
import { readFrame } from '../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../src/server/trpc/server';
import { loadUserData } from '../../../src/server/userData/load';
import { CATEGORY_PARAM, LEGACY_CATEGORY_PARAM } from './categoryParam';
import { StatsView } from './StatsView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Statistics (docs/redesign.md 3.3): the server draws the frame and starts one query for each section; the
 * islands show the data, one section at a time (tRPC spec §04). `?cat=` is the category filter (`?c=` of an
 * old link too); a ‹ › past the current period opens a forecast period.
 */
export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const frame = await readFrame(searchParams);
  const { def, today, locale, currency, params } = frame;
  // `loadUserData` and `requireWebUser` are the `cache()`d reads of `readFrame`: no second read.
  const data = await loadUserData((await requireWebUser()).id);
  // How far ‹ › may go past the current period: the forecast periods, as `stats.*` reads them.
  const reach = navigatorReach({ data, def, today });
  const period = periodFromParam(def, today, params[PERIOD_PARAM], reach);
  const rawCategory = params[CATEGORY_PARAM] ?? params[LEGACY_CATEGORY_PARAM];
  const category = rawCategory === undefined || rawCategory === '' ? null : rawCategory;

  const input = { period: period.range.start };
  prefetch(trpc.stats.figures.queryOptions(input));
  prefetch(trpc.stats.periods.queryOptions({ ...input, categoryId: category }));
  if (period.ahead > 0) {
    prefetch(trpc.stats.forecast.queryOptions(input));
  } else {
    prefetch(trpc.stats.daily.queryOptions(input));
    prefetch(trpc.stats.flow.queryOptions(input));
    prefetch(trpc.stats.where.queryOptions(input));
    prefetch(trpc.stats.tags.queryOptions(input));
  }

  const previous = shiftPeriod(def, period.range, -1);
  const forward = shiftPeriod(def, period.range, 1);
  const limit = shiftPeriod(def, periodContaining(def, today), reach);
  const next = forward.start <= limit.start ? forward : null;
  return (
    <HydrateClient>
      <StatsView
        // A new period starts with no open list.
        key={period.range.start}
        period={{
          start: period.range.start,
          end: period.range.end,
          isCurrent: period.isCurrent,
          elapsed: period.elapsed,
          length: period.length,
          ahead: period.ahead,
        }}
        periodLabel={formatPeriodRange(period.range, locale, today)}
        neighbours={{ previous, next }}
        initialCategory={category}
        today={today}
        def={def}
        currency={currency}
        locale={locale}
        minorDigits={getCurrency(currency).minorDigits}
        messages={statsMessages(catalogs[locale])}
      />
    </HydrateClient>
  );
}
