import type { Locator, Page } from '@playwright/test';
import { SYNC_SCHEMA_VERSION } from '@saldo/core';
import { E2E_ORIGIN } from './env';
import { expect, test } from './fixtures';
import { localToday } from './support/ledger';
import { readLedger } from './support/ledgerRows';
import { createMember, type Member } from './support/members';

/**
 * A monthly expense that a phone creates through the sync API: the web cannot create a series. It starts in ten
 * days, so no row of it is recorded yet. The seeded series start with the history and all have recorded rows.
 */
async function pushNewSeries(member: Member, description: string, amount: number): Promise<void> {
  const ledger = await readLedger(member);
  const account = ledger.accounts.find(
    (row) => row.goalTarget === undefined && !row.parentAccountId,
  );
  const category = ledger.categories.find(
    (row) => row.direction === 'expense' && row.parentId === null,
  );
  if (account === undefined || category === undefined) throw new Error('the seed has no account');
  const id = crypto.randomUUID();
  const updatedAt = `${String(Date.now()).padStart(15, '0')}-0000-e2e-phone`;
  const response = await member.context.request.post('/api/sync/push', {
    headers: { Origin: E2E_ORIGIN },
    data: {
      schemaVersion: SYNC_SCHEMA_VERSION,
      deviceId: 'e2e-phone',
      changes: [
        {
          entity: 'recurrence',
          id,
          updatedAt,
          deletedAt: null,
          data: {
            id,
            createdAt: new Date().toISOString(),
            updatedAt,
            deletedAt: null,
            frequency: 'monthly',
            interval: 1,
            startDate: localToday(10),
            endDate: null,
            template: {
              kind: 'expense',
              amount,
              accountId: account.id,
              toAccountId: null,
              categoryId: category.id,
              description,
              tagIds: [],
              excludeFromTotals: false,
            },
          },
        },
      ],
    },
  });
  const body = (await response.json()) as { results: { status: string; error?: string }[] };
  expect(body.results).toEqual([expect.objectContaining({ status: 'applied' })]);
}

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
  await pushNewSeries(member, 'Rivista', 899);

  await page.goto('/profile/recurrences');
  await expect(page.getByRole('heading', { name: t('recurrence.monthlyAverage') })).toBeVisible();
  await expect(seriesRow(page, 'Rivista')).toContainText('8,99');

  // «Salva» with a new amount. Rivista has no recorded row: no scope question, and the series keeps its id
  // (bug 3.6i: the save replaced it with a new series). The server makes the rows of the next dates (D2).
  await seriesRow(page, 'Rivista').click();
  await expect(page).toHaveURL(/\?r=/);
  const rivistaId = new URL(page.url()).searchParams.get('r');
  const form = page.getByRole('form', { name: t('recurrence.editTitle') });
  await form.getByLabel(t('txForm.amount')).fill('20');
  await expect(form.getByRole('group', { name: t('recurrence.scopeLabel') })).toHaveCount(0);

  // R7: «Il giorno» without a date does not save «Mai».
  await form
    .getByRole('group', { name: t('recurrence.end') })
    .getByRole('button', { name: t('recurrence.endOnDate') })
    .click();
  await form.getByRole('button', { name: t('common.save') }).click();
  await expect(form.getByText(t('recurrence.missing_endDate'))).toBeVisible();
  await form
    .getByRole('group', { name: t('recurrence.end') })
    .getByRole('button', { name: t('recurrence.endNever') })
    .click();

  await form.getByRole('button', { name: t('common.save') }).click();
  await expect(page.getByText(t('recurrence.updatedToast'))).toBeVisible();
  await expect(seriesRow(page, 'Rivista')).toContainText('20,00');
  await seriesRow(page, 'Rivista').click();
  // The URL changes in place: wait for it before reading the id.
  await expect(page).toHaveURL(/\?r=/);
  expect(new URL(page.url()).searchParams.get('r')).toBe(rivistaId);
  await page
    .getByRole('form', { name: t('recurrence.editTitle') })
    .getByRole('button', { name: t('common.cancel') })
    .click();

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
