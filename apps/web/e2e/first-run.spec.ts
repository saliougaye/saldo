import { CYCLE_START_DAY_CHOICES, currentPeriod, type PeriodKind } from '@saldo/core';
import { formatDayMonth, formatMoney, formatPeriodRange } from '@saldo/i18n/format';
import { plural } from '@saldo/i18n/translate';
import { expect, test } from './fixtures';
import { localToday } from './support/ledger';
import { createMember } from './support/members';

/** The period that the answers give today, as the page writes it. */
function period(kind: PeriodKind, startDay: number) {
  const today = localToday();
  const { range } = currentPeriod({ kind, startDay }, today);
  return {
    today,
    range,
    start: formatDayMonth(range.start, 'it'),
    end: formatDayMonth(range.end, 'it'),
  };
}

/** A Spendee export with today's date (E13): «Carta BPM» adds up to −16,70 €, «Contanti casa» to +30 €. */
function walletsFile(): { name: string; mimeType: string; buffer: Buffer } {
  const day = localToday();
  const lines = [
    'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author',
    `${day}T12:00:00+01:00,Carta BPM,Expense,Food & Drink,-12.50,EUR,Pranzo da Mario,lavoro,Ada`,
    `${day}T09:00:00+01:00,Carta BPM,Expense,Food & Drink,-4.20,EUR,Caffè al bar,,Ada`,
    `${day}T18:00:00+01:00,Contanti casa,Income,Rimborsi vari,30,EUR,Rimborso cena,,Ada`,
  ];
  return {
    name: 'spendee.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(lines.join('\n'), 'utf8'),
  };
}

test('first run from zero: restore line, pay cycle, a tile that names the account, preview, «Tutto pronto», Home', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Primo',
    email: 'first-run-fresh@e2e.test',
    skipOnboarding: true,
  });
  const { page } = member;
  await expect(page.getByRole('heading', { name: t('onboarding.startTitle') })).toBeVisible();

  // E12: the restore is a phone action. The row shows one sentence and the chooser stays.
  await page.getByRole('button', { name: t('onboarding.startRestore') }).click();
  await expect(page.getByRole('status')).toHaveText(t('onboarding.restoreOnPhone'));

  await page.getByRole('button', { name: t('onboarding.startFresh') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.periodTitle') })).toBeFocused();
  await page.getByRole('radio', { name: t('period.kind_cycle') }).click();
  await page.getByRole('button', { name: t('common.continue') }).click();

  // E9: the cycle day is a step of its own, with the days of core.
  await expect(page.getByRole('heading', { name: t('onboarding.cycleTitle') })).toBeFocused();
  const days = page.getByRole('radiogroup', { name: t('onboarding.cycleTitle') });
  await expect(days.getByRole('radio')).toHaveCount(CYCLE_START_DAY_CHOICES.length);
  await days.getByRole('radio', { name: '15', exact: true }).click();
  const cycle = period('cycle', 15);
  const preview = page.getByRole('region', { name: t('onboarding.previewTitle') });
  await expect(preview).toContainText(formatPeriodRange(cycle.range, 'it', cycle.today));
  await page.getByRole('button', { name: t('common.continue') }).click();

  // E10, A3: the name follows the type until the user types one.
  await expect(page.getByRole('heading', { name: t('onboarding.accountTitle') })).toBeFocused();
  const name = page.getByLabel(t('onboarding.accountName'));
  await expect(name).toHaveValue(t('accounts.namePlaceholder.checking'));
  await page
    .getByRole('radiogroup', { name: t('onboarding.accountType') })
    .getByRole('radio', { name: t('accountTypes.cash') })
    .click();
  await expect(name).toHaveValue(t('accounts.namePlaceholder.cash'));
  await expect(preview).toContainText(t('accounts.namePlaceholder.cash'));
  await page.getByRole('button', { name: t('common.continue') }).click();

  await expect(page.getByRole('heading', { name: t('onboarding.balanceTitle') })).toBeFocused();
  await page.getByLabel(t('onboarding.accountBalance')).fill('250');
  await page.getByRole('button', { name: t('common.continue') }).click();

  // E11: twelve chips, all on; one off leaves eleven.
  await expect(page.getByRole('heading', { name: t('onboarding.categoriesTitle') })).toBeFocused();
  // Exact: «Trasporti» holds «sport» too.
  await page.getByRole('button', { name: t('seed.sport'), exact: true }).click();
  await expect(page.getByText(t('onboarding.categoriesSelected', { count: 11 }))).toBeVisible();
  await page.getByRole('button', { name: t('common.start') }).click();

  await expect(page.getByRole('heading', { name: t('onboarding.doneTitle') })).toBeFocused();
  await expect(
    page.getByText(
      plural(t, 'it', 'onboarding.doneBody', 11, {
        account: t('accounts.namePlaceholder.cash'),
        amount: formatMoney(25000, 'EUR', 'it'),
        start: cycle.start,
        end: cycle.end,
      }),
    ),
  ).toBeVisible();
  await page.getByRole('button', { name: t('onboarding.goHome') }).click();

  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole('region', { name: t('home.startTitle') })).toBeVisible();
  // The first run is done: `/onboarding` sends the account home.
  await page.goto('/onboarding');
  await expect(page).toHaveURL(/\/home$/);
  await member.context.close();
});

test('first run from an export: currency, file, preview, balances, «Tutto pronto»', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Importa primo',
    email: 'first-run-import@e2e.test',
    skipOnboarding: true,
  });
  const { page } = member;

  await page.getByRole('button', { name: t('onboarding.startImport') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.periodTitle') })).toBeFocused();
  await page.getByRole('button', { name: t('common.continue') }).click();

  await expect(
    page.getByRole('heading', { name: t('onboarding.importCurrencyTitle') }),
  ).toBeFocused();
  await page.getByRole('button', { name: t('common.continue') }).click();

  await expect(page.getByRole('heading', { name: t('onboarding.importFileTitle') })).toBeFocused();
  await page.locator('input[type=file]').setInputFiles(walletsFile());
  await expect(page.getByText(t('csvImport.recognised_spendee'))).toBeVisible();
  await page.getByRole('button', { name: t('csvImport.seePreview') }).click();
  // Anteprima's three figures (mockup `.isum`).
  await expect(page.getByText(t('csvImport.statToImport', { count: 3 }))).toBeVisible();
  await expect(page.getByText(t('csvImport.statDuplicates_other', { count: 0 }))).toBeVisible();
  await expect(page.getByText(t('csvImport.statErrors_other', { count: 0 }))).toBeVisible();
  // C5: no «Valori nel file», every value of the file is new.
  await expect(page.getByText(t('csvImport.fileValues'))).toHaveCount(0);
  await page.getByRole('button', { name: t('common.continue') }).click();

  await expect(
    page.getByRole('heading', { name: t('onboarding.importBalancesTitle') }),
  ).toBeFocused();
  await expect(page.getByLabel('Contanti casa')).toBeVisible();
  await page.getByLabel('Carta BPM').fill('100');
  await page.getByRole('button', { name: t('common.start') }).click();

  const month = period('month', 27);
  await expect(page.getByRole('heading', { name: t('onboarding.doneTitle') })).toBeFocused();
  await expect(
    page.getByText(
      plural(t, 'it', 'onboarding.doneImportBody', 3, { start: month.start, end: month.end }),
    ),
  ).toBeVisible();
  await page.getByRole('button', { name: t('onboarding.goHome') }).click();
  await expect(page).toHaveURL(/\/home$/);

  // One transaction wrote both accounts of the file.
  await page.goto('/accounts');
  await expect(page.getByRole('main').getByText('Carta BPM').first()).toBeVisible();
  await expect(page.getByRole('main').getByText('Contanti casa').first()).toBeVisible();
  await member.context.close();
});
