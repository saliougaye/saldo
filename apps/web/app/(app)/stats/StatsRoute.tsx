'use client';

import { FORECAST_PERIODS, periodContaining, shiftPeriod } from '@saldo/core';
import { formatPeriodRange } from '@saldo/i18n/format';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { useFrame } from '../../../src/client/frame';
import { useTRPC } from '../../../src/client/trpc';
import { PERIOD_PARAM, periodFromParam } from '../../../src/features/period/periodParams';
import type { StatsMessages } from '../../../src/i18n/statsMessages';
import { BrowserSections } from '../../../src/ui/AsyncSection';
import { CATEGORY_PARAM, LEGACY_CATEGORY_PARAM } from './categoryParam';
import { prefetchStats, StatsView } from './StatsView';

/**
 * Until `stats.reach` answers, a `?p=` up to the forecast's limit is kept: a link to a forecast period must not
 * fall back to today while the query runs. The answer then narrows it (spec 2026-12-07 §03).
 */
const UNKNOWN_REACH = FORECAST_PERIODS;

/**
 * Statistics' frame, drawn in the browser (spec 2026-12-07). `?cat=` is the category filter (`?c=` of an old
 * link too); a ‹ › past the current period opens a forecast period, as far as `stats.reach` allows.
 */
export function StatsRoute({ messages }: { messages: StatsMessages }) {
  const { def, today, locale, currency, minorDigits } = useFrame();
  const trpc = useTRPC();
  const search = useSearchParams();
  const known = useQuery(trpc.stats.reach.queryOptions()).data;
  const period = periodFromParam(
    def,
    today,
    search.get(PERIOD_PARAM) ?? undefined,
    known ?? UNKNOWN_REACH,
  );
  // While the reach is unknown, › goes no further than the period on screen.
  const reach = known ?? period.ahead;
  const rawCategory = search.get(CATEGORY_PARAM) ?? search.get(LEGACY_CATEGORY_PARAM);
  const category = rawCategory === null || rawCategory === '' ? null : rawCategory;
  const previous = shiftPeriod(def, period.range, -1);
  const forward = shiftPeriod(def, period.range, 1);
  const limit = shiftPeriod(def, periodContaining(def, today), reach);
  const next = forward.start <= limit.start ? forward : null;
  const client = useQueryClient();
  const start = period.range.start;
  // The cards are nested under the figures: start all their queries at once, as the server prefetch did
  // (spec 2026-12-07 §04). A query that a card has started already is not sent again.
  useEffect(() => {
    prefetchStats(trpc, client, start, today, category);
  }, [trpc, client, start, today, category]);
  return (
    <BrowserSections>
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
        minorDigits={minorDigits}
        messages={messages}
      />
    </BrowserSections>
  );
}
