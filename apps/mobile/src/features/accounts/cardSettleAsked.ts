import { diffDays, isLocalDate, type LocalDate } from '@saldo/core';
import type { KvStore } from '../../db/kv';

/**
 * When the card settle prompt was last shown, per statement (spec 2026-12-10-card-settle-prompt, C4): a JSON map
 * from `cardSettlePromptKey` to the day. Device-local, never synced: each phone asks once a day on its own.
 */
export const CARD_SETTLE_ASKED_KEY = 'cardSettleAsked';

/** An entry older than this is of a statement long out of its window: the next write drops it. */
const KEEP_DAYS = 62;

/** The stored map, or an empty one when the value is missing or unreadable. */
export function readAsked(kv: Pick<KvStore, 'get'>): Record<string, LocalDate> {
  const raw = kv.get(CARD_SETTLE_ASKED_KEY);
  if (raw === null) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
  const out: Record<string, LocalDate> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === 'string' && isLocalDate(value)) out[key] = value;
  }
  return out;
}

/** Records that the prompt of `key` was shown on `today`, and drops the entries older than 62 days. */
export function markAsked(kv: Pick<KvStore, 'get' | 'set'>, key: string, today: LocalDate): void {
  const next: Record<string, LocalDate> = {};
  for (const [stored, day] of Object.entries(readAsked(kv))) {
    if (diffDays(day, today) <= KEEP_DAYS) next[stored] = day;
  }
  next[key] = today;
  kv.set(CARD_SETTLE_ASKED_KEY, JSON.stringify(next));
}
