// apps/web/app/(app)/stats/page.tsx
import { catalogs } from '@saldo/i18n';
import { statsMessages } from '../../../src/i18n/statsMessages';
import { readPageLocale } from '../../../src/server/page/frame';
import { StatsRoute } from './StatsRoute';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Statistics (docs/redesign.md 3.3): the server gives the messages only. The browser draws the frame and each
 * section reads its own query (spec 2026-12-07).
 */
export default async function StatsPage() {
  const { locale } = await readPageLocale();
  return <StatsRoute messages={statsMessages(catalogs[locale])} />;
}
