'use client';

import { shiftPeriod } from '@saldo/core';
import { formatPeriodRange } from '@saldo/i18n/format';
import { useSearchParams } from 'next/navigation';
import { useFrame } from '../../../src/client/frame';
import {
  PERIOD_PARAM,
  periodFromParam,
  periodSteps,
} from '../../../src/features/period/periodParams';
import type { HomeMessages } from '../../../src/i18n/homeMessages';
import { BrowserSections } from '../../../src/ui/AsyncSection';
import { HomeView } from './HomeView';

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
