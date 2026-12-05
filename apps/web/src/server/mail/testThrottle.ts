/** A14: one test email for each admin every 10 seconds. */
export const TEST_EMAIL_INTERVAL_MS = 10_000;

export interface TestEmailThrottle {
  /** Whether this admin may send a test now. When it may, the call is counted. */
  allow(adminId: string, now: number): boolean;
  /** How many admins are remembered. */
  size(): number;
  reset(): void;
}

/**
 * The limit of «Invia email di prova» (D17, A14). It counts the caller, not the mailbox: the test goes to the admin's
 * own address, so one admin cannot flood anybody else. Every call that passes the guard counts, a failed send too,
 * so a wrong SMTP host cannot be used to hammer it.
 *
 * Pure: the clock is passed in. In memory and per process, like `mailThrottle`: a second replica has its own
 * counters. An admin whose window is over is dropped on the next call, so the map holds the admins of the last
 * 10 seconds only. A clock that goes back counts as inside the window.
 */
export function createTestEmailThrottle(intervalMs = TEST_EMAIL_INTERVAL_MS): TestEmailThrottle {
  const last = new Map<string, number>();
  return {
    allow(adminId, now) {
      for (const [id, at] of last) {
        if (now - at >= intervalMs) last.delete(id);
      }
      const previous = last.get(adminId);
      if (previous !== undefined && now - previous < intervalMs) return false;
      last.set(adminId, now);
      return true;
    },
    size: () => last.size,
    reset() {
      last.clear();
    },
  };
}

/** The process's one limit. */
export const testEmailThrottle: TestEmailThrottle = createTestEmailThrottle();
