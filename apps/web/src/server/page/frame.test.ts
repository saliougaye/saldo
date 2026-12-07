import type { Settings } from '@saldo/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFrame, readPageLocale } from './frame';

// `readFrame` is the request's own code (a session, a database, Next's `redirect`): these stand in
// for them, so the one thing under test is what it does with a projection that has no settings.
const loaded = vi.hoisted(() => ({ settings: null as Settings | null }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock('../auth/currentUser', () => ({
  requireWebUser: async () => ({ id: 'user-1', displayName: 'Ada', email: 'ada@example.com' }),
}));
vi.mock('../userData/load', () => ({
  loadSettings: async () => loaded.settings,
}));
vi.mock('../../i18n/server', () => ({
  userI18n: async () => ({ locale: 'it', t: (key: string) => key }),
}));
vi.mock('../env', () => ({ env: () => ({ defaultTimeZone: 'Europe/Rome' }) }));

describe('readFrame', () => {
  beforeEach(() => {
    loaded.settings = null;
  });

  it('sends an account that has never onboarded to /onboarding (§17.1.2)', async () => {
    await expect(readFrame(Promise.resolve({}))).rejects.toThrow('redirect:/onboarding');
  });

  it('readPageLocale sends it to /onboarding too: a page drawn in the browser keeps the guard', async () => {
    await expect(readPageLocale()).rejects.toThrow('redirect:/onboarding');
  });
});
