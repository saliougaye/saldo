import { createTestContext } from '../testing';

const SETTINGS_INPUT = {
  periodKind: 'month',
  cycleStartDay: 27,
  currency: 'EUR',
  language: 'system',
  theme: 'system',
  onboardingCompletedAt: '2026-12-01T10:00:00.000Z',
} as const;

describe('settings repository: cardSettlePrompt', () => {
  it('reads back null for a row written without the field (not asked yet)', () => {
    const { repos } = createTestContext();
    repos.settings.create(SETTINGS_INPUT);
    expect(repos.settings.get()?.cardSettlePrompt).toBeNull();
  });

  it('stores the answer as a boolean through the SQLite column, both ways', () => {
    const { repos } = createTestContext();
    repos.settings.create(SETTINGS_INPUT);
    repos.settings.update({ cardSettlePrompt: true });
    expect(repos.settings.get()?.cardSettlePrompt).toBe(true);
    repos.settings.update({ cardSettlePrompt: false });
    expect(repos.settings.get()?.cardSettlePrompt).toBe(false);
  });
});
