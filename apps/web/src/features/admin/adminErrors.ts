import type { Translate } from '@saldo/i18n/translate';
import { TRPCClientError } from '@trpc/client';
import { adminErrorStrings, settingsErrorStrings } from './errorStrings';

/** The reason of a refused write (`data.reason`); `null` for a network error. */
export function reasonOf(error: unknown): string | null {
  const reason = error instanceof TRPCClientError ? error.data?.reason : null;
  return typeof reason === 'string' ? reason : null;
}

/**
 * The sentence of a refused account or invite write. `conflict` (M10) means the page is older than the account: it
 * reads as `notFound`, «reload the page».
 */
export function adminErrorText(t: Translate, error: unknown): string {
  const lines = adminErrorStrings(t);
  switch (reasonOf(error)) {
    case 'self':
      return lines.self;
    case 'notFound':
    case 'conflict':
      return lines.notFound;
    case 'emailMismatch':
      return lines.emailMismatch;
    case 'invalid':
      return lines.invalid;
    default:
      return lines.unexpected;
  }
}

/** The sentence of a refused settings write, and of the test-email limit (A14). */
export function settingsErrorText(t: Translate, error: unknown): string {
  const lines = settingsErrorStrings(t);
  switch (reasonOf(error)) {
    case 'locked':
      return lines.locked;
    case 'invalid':
      return lines.invalid;
    case 'passwordRequired':
      return lines.passwordRequired;
    case 'tooSoon':
      return t('admin.settings.test.tooSoon');
    default:
      return lines.unexpected;
  }
}
