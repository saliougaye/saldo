import { EMPTY_FILTERS } from '@saldo/core';
import { describe, expect, it } from 'vitest';
import { dataWith, tx } from '../test/fixtures';
import { facetOptions } from './facetOptions';
import { listModel } from './listModel';
import { listView } from './listView';

describe('listModel', () => {
  // Bug (visual review §5): «Mostra N voci» on the filter sheet counted the rows after today too, so it
  // said «Mostra 20 voci» over a list of «18 voci». The button counts what the list shows under the days.
  it('«Mostra N voci» counts the rows up to today, as the summary line does', () => {
    const today = '2026-09-15';
    const data = dataWith([
      tx({ id: 'settled', amount: 100, date: '2026-09-10' }),
      tx({ id: 'upcoming', amount: 100, date: '2026-09-28' }),
    ]);
    const view = listView({
      data,
      filters: EMPTY_FILTERS,
      today,
      period: {
        range: { start: '2026-09-01', end: '2026-09-30' },
        isCurrent: true,
        elapsed: 15,
        length: 30,
      },
    });
    const model = listModel({
      days: view.days,
      upcomingDays: view.upcomingDays,
      filters: EMPTY_FILTERS,
      options: facetOptions(data),
      today,
    });
    expect(model.upcoming.count).toBe(1);
    expect(model.totals.count).toBe(1);
    expect(model.count).toBe(model.totals.count);
  });
});
