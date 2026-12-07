import { expect, test } from './fixtures';
import { localToday, pickOption } from './support/ledger';
import { createMember } from './support/members';
import { txRow } from './support/txPage';

/**
 * A Spendee export made in memory (E9), with today's date so the rows land in the current period. «Conto
 * principale» exists after the default onboarding; «Carta BPM», «Food & Drink», «Rimborsi vari» and the tag
 * «lavoro» do not.
 */
function spendeeFile(): { name: string; mimeType: string; buffer: Buffer } {
  const day = localToday();
  const lines = [
    'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author',
    `${day}T12:00:00+01:00,Conto principale,Expense,Food & Drink,-12.50,EUR,Pranzo da Mario,lavoro,Ada`,
    `${day}T09:00:00+01:00,Carta BPM,Expense,Food & Drink,-4.20,EUR,Caffè al bar,,Ada`,
    `${day}T18:00:00+01:00,Conto principale,Income,Rimborsi vari,30,EUR,Rimborso cena,,Ada`,
  ];
  return {
    name: 'spendee.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(lines.join('\n'), 'utf8'),
  };
}

test('import a CSV: columns, values, preview, result, and a second run that finds only duplicates', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, { name: 'Importa', email: 'import-csv@e2e.test' });
  const { page } = member;
  const file = spendeeFile();
  const en = (key: string, count: number) =>
    t(`${key}_${count === 1 ? 'one' : 'other'}`, { count });
  /** Anteprima's three figures (mockup `.isum`). */
  const expectSummary = async (imported: number, skipped: number, errors: number) => {
    await expect(page.getByText(t('csvImport.statToImport', { count: imported }))).toBeVisible();
    await expect(page.getByText(en('csvImport.statDuplicates', skipped))).toBeVisible();
    await expect(page.getByText(en('csvImport.statErrors', errors))).toBeVisible();
  };

  await page.goto('/profile/import');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { name: t('csvImport.title') })).toBeFocused();
  await page.locator('input[type=file]').setInputFiles(file);

  // A good file opens «Colonne» at once (E7), with the Spendee preset.
  await expect(page.getByText(t('csvImport.recognised_spendee'))).toBeVisible();
  await expect(
    page.getByRole('combobox', { name: t('csvImport.field_account'), exact: true }),
  ).toContainText('Wallet');
  await page.getByRole('button', { name: t('csvImport.seePreview') }).click();

  // «Anteprima»: three rows, then «Food & Drink» goes to the seed category «Ristoranti» (D15).
  await expectSummary(3, 0, 0);
  await pickOption(page, 'Food & Drink', t('seed.restaurants'));
  await expect(page.getByRole('combobox', { name: 'Food & Drink', exact: true })).toContainText(
    t('seed.restaurants'),
  );

  // Bug (visual review): after «Importa» the page stayed scrolled down and the result was above the window. Start
  // from the bottom of the page, as a person who read the whole preview does.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.getByRole('button', { name: t('csvImport.confirm', { count: 3 }) }).click();
  const result = page.getByRole('heading', { name: en('csvImport.resultCount', 3) });
  await expect(result).toBeFocused();
  // The result heading is in the window, under the sticky top bar.
  await expect(async () => {
    const bar = await page.locator('header').first().boundingBox();
    const heading = await result.boundingBox();
    const viewport = page.viewportSize();
    expect(bar).not.toBeNull();
    expect(heading).not.toBeNull();
    expect(viewport).not.toBeNull();
    if (bar === null || heading === null || viewport === null) return;
    expect(heading.y).toBeGreaterThanOrEqual(bar.y + bar.height);
    expect(heading.y + heading.height).toBeLessThanOrEqual(viewport.height);
  }).toPass();

  await page.getByRole('link', { name: t('csvImport.seeTransactions') }).click();
  await expect(page).toHaveURL(/\/transactions$/);
  await expect(txRow(page, 'Pranzo da Mario')).toBeVisible();
  await expect(txRow(page, 'Caffè al bar')).toBeVisible();
  await expect(txRow(page, 'Rimborso cena')).toBeVisible();

  // The same file again: every row is already there, so there is nothing to import.
  await page.goto('/profile/import');
  await page.waitForLoadState('networkidle');
  await page.locator('input[type=file]').setInputFiles(file);
  await page.getByRole('button', { name: t('csvImport.seePreview') }).click();
  await expectSummary(0, 3, 0);
  await expect(
    page.getByRole('button', { name: t('csvImport.confirm', { count: 0 }) }),
  ).toBeDisabled();

  await member.context.close();
});
