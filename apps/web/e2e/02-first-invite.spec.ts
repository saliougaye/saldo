import { expect, test } from './fixtures';
import { openAdmin } from './support/admin';

/**
 * Right after `01-setup`, before any spec mints an invite for its members: the only moment the
 * shared database has no invite, so this file runs second (Playwright takes the files in order).
 */
test('REGRESSION: the first invite minted in the page keeps its code on screen until «Fatto»', async ({
  browser,
  t,
}) => {
  // The mint revalidated `/admin`, the page came back with one row, and the form under the empty
  // state unmounted: the code, held only in its state, was never shown. Redesign 3.6d (M3): the
  // card reads the mutation, above the list, so the refetch of the list cannot unmount it.
  const { page } = await openAdmin(browser);
  await page.goto('/admin/invites');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: t('admin.invites.createFirst') })).toBeVisible();

  await main.getByLabel(t('admin.invites.label')).fill('Primo invito');
  await main.getByRole('button', { name: t('admin.invites.create') }).click();

  await expect(main.getByText(t('admin.invites.copyNow'))).toBeVisible();
  const code = main.locator('p', { hasText: /^[A-Z0-9-]{16,}$/ }).first();
  await expect(code).toBeVisible();
  // The list and the menu refetched behind the card: the Inviti item counts the new invite.
  const menu = page.getByRole('navigation', { name: t('profile.title') });
  await expect(
    menu.getByRole('link', { name: new RegExp(`^${t('admin.nav.invites')}`) }),
  ).toContainText('1');
  await expect(code).toBeVisible();

  await main.getByRole('button', { name: t('admin.invites.done') }).click();
  await expect(main.getByText(t('admin.invites.copyNow'))).toHaveCount(0);
  await expect(main.getByText(t('admin.invites.createFirst'))).toHaveCount(0);
  await expect(main.getByRole('listitem').filter({ hasText: 'Primo invito' })).toBeVisible();
});
