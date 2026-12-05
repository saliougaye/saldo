import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { createMember } from './support/members';

/** A row of Ricorrenti: a button in `main` that holds the series name. */
function seriesRow(page: Page, name: string): Locator {
  return page.getByRole('main').locator(`[data-name="${name}"]`).getByRole('button').first();
}

test('Ricorrenti: edit the amount of a series, then stop another and undo the stop', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Nadia',
    email: 'nadia-recurrences@e2e.test',
    seed: true,
  });
  const { page } = member;

  await page.goto('/profile/recurrences');
  await expect(page.getByRole('heading', { name: t('recurrence.monthlyAverage') })).toBeVisible();
  await expect(seriesRow(page, 'Netflix')).toContainText('12,99');

  // «Salva» with a new amount: the next ones take it (D3), and the server makes their rows (D2).
  await seriesRow(page, 'Netflix').click();
  await expect(page).toHaveURL(/\?r=/);
  const form = page.getByRole('form', { name: t('recurrence.editTitle') });
  await form.getByLabel(t('txForm.amount')).fill('20');
  await expect(form.getByRole('group', { name: t('recurrence.scopeLabel') })).toBeVisible();
  await form.getByRole('button', { name: t('common.save') }).click();
  await expect(page.getByText(t('recurrence.updatedToast'))).toBeVisible();
  await expect(seriesRow(page, 'Netflix')).toContainText('20,00');

  // «Interrompi», then «Annulla» (D4).
  await seriesRow(page, 'Spotify').click();
  await page
    .getByRole('form', { name: t('recurrence.editTitle') })
    .getByRole('button', { name: t('recurrence.stopShort') })
    .click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText(t('recurrence.stopTitle', { name: 'Spotify' }));
  await dialog.getByRole('button', { name: t('recurrence.stopShort') }).click();
  await expect(page.getByText(t('recurrence.stopped'))).toBeVisible();
  await expect(seriesRow(page, 'Spotify')).toHaveCount(0);
  await page.getByRole('button', { name: t('common.undo') }).click();
  await expect(seriesRow(page, 'Spotify')).toBeVisible();

  // A reload keeps the open form (A16).
  await seriesRow(page, 'Spotify').click();
  await page.reload();
  await expect(page.getByRole('form', { name: t('recurrence.editTitle') })).toBeVisible();

  await member.context.close();
});
