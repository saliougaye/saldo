import {
  addDays,
  type LocalDate,
  type PeriodDef,
  parseLocalDate,
  periodContaining,
} from '@saldo/core';
import {
  type AppLocale,
  formatDayMonth,
  formatDayMonthYear,
  formatMonthYear,
  weekdayLabels,
} from '@saldo/i18n/format';
import type { Translate } from '@saldo/i18n/translate';
import type { DateFieldStrings } from '../ui/DateField';

/** The strings of `DateField` and `DatePicker`: the same in every form that picks a day. */
export function dateFieldStrings(
  t: Translate,
  locale: AppLocale,
  today: LocalDate,
): DateFieldStrings {
  const thisYear = parseLocalDate(today).year;
  return {
    today: t('txForm.today'),
    yesterday: t('txForm.yesterday'),
    previousMonth: t('calendar.previousMonth'),
    nextMonth: t('calendar.nextMonth'),
    monthTitle: (year, month) => formatMonthYear({ year, month }, locale),
    weekdays: weekdayLabels(locale, 'monday'),
    label: (date) => {
      if (date === today) return t('txForm.today');
      if (date === addDays(today, -1)) return t('txForm.yesterday');
      return parseLocalDate(date).year === thisYear
        ? formatDayMonth(date, locale)
        : formatDayMonthYear(date, locale);
    },
    placeholder: t('calendar.pickDate'),
  };
}

/** The line under a transaction's calendar: «Periodo in corso, 27 nov – 26 dic.», or the other period's. */
export function periodLine(
  t: Translate,
  def: PeriodDef,
  today: LocalDate,
  rangeLabel: (start: LocalDate, end: LocalDate) => string,
): (date: LocalDate) => string {
  const current = periodContaining(def, today).start;
  return (date) => {
    const range = periodContaining(def, date);
    return t(range.start === current ? 'web.composer.currentPeriod' : 'web.composer.otherPeriod', {
      range: rangeLabel(range.start, range.end),
    });
  };
}
