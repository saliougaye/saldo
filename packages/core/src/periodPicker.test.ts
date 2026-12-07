import { describe, expect, it } from 'vitest';
import type { PeriodDef } from './period';
import {
  canPickPeriod,
  pickerMonths,
  pickerPageOf,
  pickerWeeks,
  pickerYears,
  shiftPickerPage,
} from './periodPicker';

const month: PeriodDef = { kind: 'month', startDay: 1 };
const week: PeriodDef = { kind: 'week', startDay: 1 };
const cycle: PeriodDef = { kind: 'cycle', startDay: 27 };
const year: PeriodDef = { kind: 'year', startDay: 1 };

describe('pickerMonths', () => {
  it('gives the twelve cycles that end in each month of the year', () => {
    const cycles = pickerMonths(cycle, 2025);
    expect(cycles).toHaveLength(12);
    expect(cycles[0]).toEqual({ start: '2024-12-27', end: '2025-01-26' });
    expect(cycles[11]).toEqual({ start: '2025-11-27', end: '2025-12-26' });
  });

  it('gives the calendar months for a month period, and for a cycle that starts on the 1st', () => {
    expect(pickerMonths(month, 2028)[1]).toEqual({ start: '2028-02-01', end: '2028-02-29' });
    expect(pickerMonths({ kind: 'cycle', startDay: 1 }, 2026)).toEqual(pickerMonths(month, 2026));
  });

  it('keeps a cycle in its month when an old build stored a start day past the 28th', () => {
    const cycles = pickerMonths({ kind: 'cycle', startDay: 31 }, 2025);
    expect(cycles[1]).toEqual({ start: '2025-01-31', end: '2025-02-27' });
    expect(cycles[2]).toEqual({ start: '2025-02-28', end: '2025-03-30' });
  });
});

describe('pickerWeeks', () => {
  it('lists every ISO week that touches the month, Monday first', () => {
    expect(pickerWeeks({ year: 2026, month: 12 })).toEqual([
      { start: '2026-11-30', end: '2026-12-06' },
      { start: '2026-12-07', end: '2026-12-13' },
      { start: '2026-12-14', end: '2026-12-20' },
      { start: '2026-12-21', end: '2026-12-27' },
      { start: '2026-12-28', end: '2027-01-03' },
    ]);
  });

  it('has four rows for a February that starts on a Monday and six for a long spread month', () => {
    expect(pickerWeeks({ year: 2021, month: 2 })).toHaveLength(4);
    expect(pickerWeeks({ year: 2026, month: 8 })).toHaveLength(6);
  });
});

describe('pickerPageOf', () => {
  it('opens a cycle on the year of the month it ends in', () => {
    expect(pickerPageOf(cycle, { start: '2025-11-27', end: '2025-12-26' })).toEqual({
      kind: 'months',
      year: 2025,
    });
    expect(pickerPageOf(cycle, { start: '2025-12-27', end: '2026-01-26' })).toEqual({
      kind: 'months',
      year: 2026,
    });
  });

  it('opens a week on the month of its Thursday', () => {
    expect(pickerPageOf(week, { start: '2025-12-29', end: '2026-01-04' })).toEqual({
      kind: 'weeks',
      year: 2026,
      month: 1,
    });
    expect(pickerPageOf(week, { start: '2026-11-30', end: '2026-12-06' })).toEqual({
      kind: 'weeks',
      year: 2026,
      month: 12,
    });
  });

  it('opens a month on its year and a year on the list of years', () => {
    expect(pickerPageOf(month, { start: '2026-03-01', end: '2026-03-31' })).toEqual({
      kind: 'months',
      year: 2026,
    });
    expect(pickerPageOf(year, { start: '2026-01-01', end: '2026-12-31' })).toEqual({
      kind: 'years',
    });
  });
});

describe('shiftPickerPage', () => {
  it('steps a year of months and a month of weeks, across the new year', () => {
    expect(shiftPickerPage({ kind: 'months', year: 2026 }, -1)).toEqual({
      kind: 'months',
      year: 2025,
    });
    expect(shiftPickerPage({ kind: 'weeks', year: 2026, month: 1 }, -1)).toEqual({
      kind: 'weeks',
      year: 2025,
      month: 12,
    });
    expect(shiftPickerPage({ kind: 'years' }, 1)).toEqual({ kind: 'years' });
  });
});

describe('pickerYears', () => {
  it('runs from the year of the first transaction to this year', () => {
    expect(pickerYears('2026-12-07', '2024-01-27')).toEqual([2024, 2025, 2026]);
  });

  it('is this year alone when there is no transaction yet', () => {
    expect(pickerYears('2026-12-07', null)).toEqual([2026]);
  });
});

describe('canPickPeriod', () => {
  const current = { start: '2026-11-27', end: '2026-12-26' };

  it('allows the current period and a closed one that has data', () => {
    expect(canPickPeriod(current, current, '2024-01-27')).toBe(true);
    expect(canPickPeriod({ start: '2023-12-27', end: '2024-01-26' }, current, '2024-01-27')).toBe(
      false,
    );
    expect(canPickPeriod({ start: '2024-01-27', end: '2024-02-26' }, current, '2024-01-27')).toBe(
      true,
    );
  });

  it('refuses a period after the current one, as the › does', () => {
    expect(canPickPeriod({ start: '2026-12-27', end: '2027-01-26' }, current, '2024-01-27')).toBe(
      false,
    );
  });

  it('allows only the current period when there is no transaction yet', () => {
    expect(canPickPeriod(current, current, null)).toBe(true);
    expect(canPickPeriod({ start: '2026-10-27', end: '2026-11-26' }, current, null)).toBe(false);
  });
});
