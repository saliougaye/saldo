// apps/web/app/(app)/accounts/page.tsx
import { catalogs } from '@saldo/i18n';
import { accountMessages } from '../../../src/i18n/accountMessages';
import { readPageLocale } from '../../../src/server/page/frame';
import { AccountsRoute } from './AccountsRoute';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Accounts (docs/redesign.md 3.4): the server gives the messages only. The browser draws the frame and reads the
 * open card from the URL; each card reads its own query (spec 2026-12-07).
 */
export default async function AccountsPage() {
  const { locale } = await readPageLocale();
  return <AccountsRoute messages={accountMessages(catalogs[locale])} />;
}
