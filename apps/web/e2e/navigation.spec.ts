import type { Page, Request } from '@playwright/test';
import { formatPeriodRange } from '@saldo/i18n';
import { expect, test } from './fixtures';
import { monthOf, previousMonth, readLedger } from './support/ledgerRows';
import { createMember } from './support/members';
import { appLocale } from './support/txPage';

/**
 * Spec 2026-12-07: the browser draws the page frame. A tab uses the page that its link prefetched, and ‹ › change
 * the URL in the browser only. Neither waits for the server to draw a page.
 */

/** A request for a page payload that a navigation waits for. A prefetch does not count: nothing waits for it. */
function isPagePayload(request: Request): boolean {
  return request.url().includes('_rsc=') && request.headers()['next-router-prefetch'] === undefined;
}

function recordPagePayloads(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (isPagePayload(request)) urls.push(new URL(request.url()).pathname);
  });
  return urls;
}

test.describe('Navigation', () => {
  test('a tab and ‹ › change the screen without a page request; Back and a reload keep the period', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Naviga',
      email: 'navigation@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const current = monthOf(ledger.today);
    const closed = previousMonth(current);
    const closedLabel = formatPeriodRange(closed, lang, ledger.today);
    const currentLabel = formatPeriodRange(current, lang, ledger.today);

    // The link of the top bar prefetches the whole page when it comes into view.
    const prefetched = page.waitForRequest(
      (request) =>
        request.url().includes('/transactions') &&
        request.url().includes('_rsc=') &&
        request.headers()['next-router-prefetch'] !== undefined,
    );
    await page.goto('/home');
    await expect(page.getByTestId('home-remaining')).toBeVisible();
    await prefetched;

    const payloads = recordPagePayloads(page);
    await page
      .getByRole('navigation', { name: t('web.shell.mainNav') })
      .getByRole('link', { name: t('tabs.transactions') })
      .click();
    await expect(page).toHaveURL(/\/transactions$/);
    await expect(page.getByText(currentLabel, { exact: true }).first()).toBeVisible();

    await page.getByRole('link', { name: t('web.shell.previousPeriod') }).click();
    await expect(page).toHaveURL(new RegExp(`/transactions\\?p=${closed.start}$`));
    await expect(page.getByText(closedLabel, { exact: true }).first()).toBeVisible();
    expect(payloads).toEqual([]);

    // ‹ added an entry to the history: Back shows the period before it.
    await page.goBack();
    await expect(page).toHaveURL(/\/transactions$/);
    await expect(page.getByText(currentLabel, { exact: true }).first()).toBeVisible();

    // A new load of a period link draws that period: the URL holds it, not the history.
    await page.goto(`/transactions?p=${closed.start}`);
    await expect(page.getByText(closedLabel, { exact: true }).first()).toBeVisible();
    await member.context.close();
  });
});
