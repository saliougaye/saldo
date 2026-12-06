import { emptyUserData, type Settings } from '@saldo/core';
import { describe, expect, it } from 'vitest';
import { pageState } from './context';

const data = emptyUserData();
const now = new Date('2026-09-28T09:00:00Z');

/** A complete, obviously-fake settings row: `UserData.settings` is the whole entity or null. */
function settingsRow(overrides: Partial<Settings>): Settings {
  return {
    id: 'settings',
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '000000000000001-0000-dev',
    deletedAt: null,
    periodKind: 'month',
    cycleStartDay: 27,
    currency: 'EUR',
    language: 'system',
    theme: 'system',
    onboardingCompletedAt: '2026-09-01T10:00:00.000Z',
    timeZone: null,
    ...overrides,
  };
}

describe('pageState', () => {
  it('uses the account’s own settings for the period, the currency and the zone', () => {
    const state = pageState({
      data: {
        ...data,
        settings: settingsRow({
          periodKind: 'cycle',
          cycleStartDay: 27,
          currency: 'SEK',
          language: 'sv',
          theme: 'dark',
          timeZone: 'Europe/Stockholm',
        }),
      },
      now,
      fallbackTimeZone: 'UTC',
      params: {},
    });
    expect(state.def).toEqual({ kind: 'cycle', startDay: 27 });
    expect(state.currency).toBe('SEK');
    expect(state.timeZone).toBe('Europe/Stockholm');
  });
});
