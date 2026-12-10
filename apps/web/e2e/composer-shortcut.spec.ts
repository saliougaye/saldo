import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { readLedger } from './support/ledgerRows';
import { createMember } from './support/members';
import { appLocale, moneyFormatter, txRow } from './support/txPage';

/**
 * ⌘↵ (Ctrl+↵ off the Mac) adds the row of the composer as «Aggiungi» does: the same rules, the same
 * disabled state, one save for one press, from any field of the composer.
 */

/** The page answers keys once it has hydrated: a key before that is lost. */
async function open(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.waitForLoadState('networkidle');
}

/** Counts the saves the page sends. */
function countSaves(page: Page): () => number {
  let saves = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/trpc/transactions.save')) saves += 1;
  });
  return () => saves;
}

test('⌘↵ adds the row of the desktop composer from any of its fields', async ({
  browser,
  t,
  locale,
}) => {
  const member = await createMember(browser, t, {
    name: 'Tasto rapido',
    email: 'composer-shortcut@e2e.test',
  });
  const { page } = member;
  const ledger = await readLedger(member);
  const money = moneyFormatter(ledger, appLocale(locale));
  const saves = countSaves(page);

  await open(page, '/transactions');
  await page.locator('body').press('n');
  const amount = page.getByRole('textbox', { name: t('web.composer.amount') });
  const where = page.getByRole('combobox', { name: t('web.composer.whereShort') });
  const chooseCategory = async () => {
    await page.locator('form [aria-haspopup]').first().click();
    await page
      .getByRole('radiogroup', { name: t('web.composer.category') })
      .getByRole('radio', { name: t('seed.restaurants'), exact: true })
      .click();
  };
  await expect(amount).toBeFocused();

  // The disabled «Aggiungi»: ⌘↵ saves nothing, and the hint says what is missing.
  await amount.fill('4,20');
  await amount.press('ControlOrMeta+Enter');
  await expect(page.getByText(t('txForm.missing_category'), { exact: true })).toBeVisible();
  expect(saves()).toBe(0);

  // From the note: the row is added, and the composer stays open, empty, on the amount.
  await chooseCategory();
  await where.fill('Cena col tasto');
  await page.getByRole('button', { name: t('web.composer.note'), exact: true }).click();
  const note = page.getByRole('textbox', { name: t('web.composer.note'), exact: true });
  await note.fill('Una nota');
  await note.press('ControlOrMeta+Enter');
  await expect(txRow(page, 'Cena col tasto')).toContainText(money(-420));
  await expect(page.getByText(t('transactions.created'), { exact: true })).toBeVisible();
  await expect(amount).toHaveValue('');
  await expect(amount).toBeFocused();
  expect(saves()).toBe(1);

  // From «Dove» with its suggestions open: ⌘↵ adds what the field says and does not pick a payee.
  // Two quick presses add one row: the first empties the composer, so the second has no amount.
  await amount.fill('3');
  await chooseCategory();
  await where.fill('Cena');
  const suggestions = page.getByRole('listbox', { name: t('web.composer.whereShort') });
  await expect(suggestions).toBeVisible();
  await where.press('ControlOrMeta+Enter');
  await where.press('ControlOrMeta+Enter');
  await expect(suggestions).toHaveCount(0);
  await expect(txRow(page, 'Cena')).toHaveCount(2);
  await expect(txRow(page, 'Cena').filter({ hasText: money(-300) })).toHaveCount(1);
  await expect(txRow(page, 'Cena col tasto')).toHaveCount(1);
  expect(saves()).toBe(2);
  await member.context.close();
});

test('⌘↵ adds the row of the add sheet on a narrow window', async ({ browser, t, locale }) => {
  const member = await createMember(browser, t, {
    name: 'Tasto foglio',
    email: 'sheet-shortcut@e2e.test',
  });
  const { page } = member;
  const ledger = await readLedger(member);
  const money = moneyFormatter(ledger, appLocale(locale));
  const saves = countSaves(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/transactions');
  await page.getByRole('button', { name: t('web.composer.bar'), exact: true }).click();
  const sheet = page.getByRole('dialog', { name: t('web.composer.bar') });
  const amount = sheet.getByRole('textbox', { name: t('web.composer.amount') });

  // The disabled «Aggiungi»: ⌘↵ saves nothing, and the sheet stays open.
  await amount.fill('6,50');
  await amount.press('ControlOrMeta+Enter');
  await expect(sheet).toBeVisible();
  expect(saves()).toBe(0);

  await sheet
    .getByRole('radiogroup', { name: t('web.composer.category') })
    .getByRole('radio', { name: t('seed.restaurants'), exact: true })
    .click();
  await sheet.getByRole('combobox', { name: t('web.composer.whereShort') }).fill('Dal foglio');
  await amount.press('ControlOrMeta+Enter');
  await expect(sheet).toHaveCount(0);
  await expect(txRow(page, 'Dal foglio')).toContainText(money(-650));
  expect(saves()).toBe(1);
  await member.context.close();
});
