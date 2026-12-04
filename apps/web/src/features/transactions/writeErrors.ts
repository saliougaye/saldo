import type { Translate } from '@saldo/i18n/translate';

/** The reasons of `WriteFailed` that have their own sentence in `web.form` (tRPC spec §05). */
const KNOWN_REASONS = new Set(['invalid', 'notFound', 'closedGoal', 'conflict']);

/** The sentence of a refused write, from its `data.reason`; `null` (the network) is «unexpected». */
export function writeFailed(t: Translate, reason: string | null): string {
  return t(
    reason !== null && KNOWN_REASONS.has(reason)
      ? `web.form.error_${reason}`
      : 'web.form.error_unexpected',
  );
}
