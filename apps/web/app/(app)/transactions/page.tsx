// apps/web/app/(app)/transactions/page.tsx
import { catalogs } from '@saldo/i18n';
import { transactionsMessages } from '../../../src/i18n/transactionsMessages';
import { readPageLocale } from '../../../src/server/page/frame';
import { TransactionsRoute } from './TransactionsRoute';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Transactions (docs/redesign.md 3.2): the server gives the messages only. The browser draws the frame, reads
 * `?t=`, `?new` and the filters, and the island filters the rows of the period (spec 2026-12-07).
 */
export default async function TransactionsPage() {
  const { locale } = await readPageLocale();
  return <TransactionsRoute messages={transactionsMessages(catalogs[locale])} />;
}
