import {
  type CurrencyCode,
  type LocalDate,
  type PeriodDef,
  readSettings,
  type Settings,
  type UserData,
} from '@saldo/core';
import {
  PERIOD_PARAM,
  periodFromParam,
  type WebPeriodView,
} from '../../features/period/periodParams';
import { todayFor } from '../userData/today';

export interface PageState {
  settings: Settings;
  /** `false` when there is no `settings` row: the account has never onboarded (§17.1.2). */
  onboarded: boolean;
  def: PeriodDef;
  currency: CurrencyCode;
  today: LocalDate;
  timeZone: string;
  period: WebPeriodView;
}

/**
 * Everything a read screen needs before it looks at a single transaction, in one place so no page
 * invents its own «today» or its own period. Pure: the caller supplies the projection and the clock.
 */
export function pageState(input: {
  data: Pick<UserData, 'settings'>;
  now: Date;
  fallbackTimeZone: string;
  params: Record<string, string | undefined>;
}): PageState {
  const settings = readSettings(input.data.settings);
  const { today, timeZone } = todayFor(settings, input.fallbackTimeZone, input.now);
  const def: PeriodDef = { kind: settings.periodKind, startDay: settings.cycleStartDay };
  return {
    settings,
    onboarded: input.data.settings !== null,
    def,
    currency: settings.currency,
    today,
    timeZone,
    period: periodFromParam(def, today, input.params[PERIOD_PARAM]),
  };
}

/**
 * Next's `searchParams`, as the one value each of our parameters means. A repeated key (`?t=a&t=b`,
 * which a hand-edited or a duplicated query string produces) keeps its **first** value: joining
 * would invent a value nothing reads, and dropping it would ignore what the user typed.
 */
export function narrowParams(
  params: Record<string, string | string[] | undefined>,
): Record<string, string | undefined> {
  const narrowed: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(params)) {
    narrowed[key] = Array.isArray(value) ? value[0] : value;
  }
  return narrowed;
}
