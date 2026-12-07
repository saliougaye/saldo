// apps/web/app/(app)/home/page.tsx
import { catalogs } from '@saldo/i18n';
import { homeMessages } from '../../../src/i18n/homeMessages';
import { readPageLocale } from '../../../src/server/page/frame';
import { HomeRoute } from './HomeRoute';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Home (docs/redesign.md 3.1): the server gives the messages only. The browser draws the frame and the sections
 * read their data (spec 2026-12-07), so the page is cheap to prefetch and a navigation waits for nothing.
 */
export default async function HomePage() {
  const { locale } = await readPageLocale();
  return <HomeRoute messages={homeMessages(catalogs[locale])} />;
}
