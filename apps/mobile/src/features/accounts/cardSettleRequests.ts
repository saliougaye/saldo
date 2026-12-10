import { useSyncExternalStore } from 'react';

/**
 * A tapped charge-day reminder, handed from `useNotificationRoutes` to `CardSettleGate` (spec
 * 2026-12-10-card-settle-prompt, C5): the card whose prompt to show, even if the phone showed it today. One at a
 * time; a second tap replaces the first. In memory only: a tap that launches the app is read again from the last
 * notification response.
 */
let pending: string | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function requestCardSettle(accountId: string): void {
  pending = accountId;
  emit();
}

export function clearCardSettleRequest(): void {
  if (pending === null) return;
  pending = null;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const snapshot = (): string | null => pending;

/** The card id of the pending request, or null. */
export function useCardSettleRequest(): string | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
