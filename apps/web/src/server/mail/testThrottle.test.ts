import { describe, expect, it } from 'vitest';
import { createTestEmailThrottle, TEST_EMAIL_INTERVAL_MS } from './testThrottle';

const T0 = Date.parse('2026-12-05T10:00:00.000Z');

describe('test email limit (A14)', () => {
  it('lets one test through, then refuses the same admin for 10 seconds', () => {
    const throttle = createTestEmailThrottle();
    expect(throttle.allow('admin-1', T0)).toBe(true);
    expect(throttle.allow('admin-1', T0 + 1)).toBe(false);
    expect(throttle.allow('admin-1', T0 + TEST_EMAIL_INTERVAL_MS - 1)).toBe(false);
    expect(throttle.allow('admin-1', T0 + TEST_EMAIL_INTERVAL_MS)).toBe(true);
  });

  it('counts each admin alone', () => {
    const throttle = createTestEmailThrottle();
    expect(throttle.allow('admin-1', T0)).toBe(true);
    expect(throttle.allow('admin-2', T0)).toBe(true);
    expect(throttle.allow('admin-1', T0 + 1)).toBe(false);
  });

  it('forgets an admin whose window is over, so the map does not grow', () => {
    const throttle = createTestEmailThrottle();
    throttle.allow('admin-1', T0);
    throttle.allow('admin-2', T0 + TEST_EMAIL_INTERVAL_MS + 1);
    expect(throttle.size()).toBe(1);
  });

  it('refuses a clock that goes back inside the window', () => {
    const throttle = createTestEmailThrottle();
    expect(throttle.allow('admin-1', T0)).toBe(true);
    expect(throttle.allow('admin-1', T0 - 5_000)).toBe(false);
  });
});
