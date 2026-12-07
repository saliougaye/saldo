import type { Page } from '@playwright/test';
import { type CurrencyCode, getCurrency, minorToAmountBuffer } from '@saldo/core';
import { expect, test } from './fixtures';
import { addTransaction, money, startsWith } from './support/ledger';
import { monthOf, previousMonth, readLedger, shiftDate } from './support/ledgerRows';
import { createMember } from './support/members';
import { literal } from './support/txPage';

const MAIN = 'Conto principale';

/** Archives the account that the default onboarding makes: the member then has none, as W11 expects. */
async function archiveMainAccount(page: Page, t: (key: string) => string): Promise<void> {
  await page.goto('/accounts');
  // The island answers once it has hydrated; without a selection the right card shows the first account.
  await page.waitForLoadState('networkidle');
  await page
    .getByRole('region', { name: MAIN, exact: true })
    .getByRole('button', { name: t('accounts.archive') })
    .click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: t('common.archive'), exact: true })
    .click();
  await expect(page).toHaveURL(/\/accounts$/);
  // The write has landed when the page offers the first account again.
  await expect(page.getByRole('heading', { name: t('accounts.whichType') })).toBeVisible();
}

test('Home: a new member sees «Per iniziare» with four steps, and an account moves it forward', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Nuovo',
    email: 'empty-home@e2e.test',
  });
  const { page } = member;
  await archiveMainAccount(page, t);

  await page.goto('/home');
  const start = page.getByRole('region', { name: t('home.startTitle') });
  await expect(start.getByRole('heading', { name: t('home.startTitle') })).toBeVisible();
  await expect(start).toContainText(t('home.startProgress', { done: 0, count: 4 }));
  await expect(start.getByRole('listitem')).toHaveCount(4);
  for (const key of ['stepAccount', 'stepTransaction', 'stepBudget', 'stepGoal']) {
    await expect(start).toContainText(t(`home.${key}`));
  }
  // Two steps are not done yet: no «Nascondi».
  await expect(start.getByRole('button', { name: t('home.startHide') })).toHaveCount(0);
  const addAccount = start.getByRole('link', { name: t('accounts.newAccount') });
  await expect(addAccount).toHaveAttribute('href', '/accounts?new');

  await addAccount.click();
  // «Nuovo conto» starts with the type tiles (redesign 3.5).
  await page.waitForLoadState('networkidle');
  await page.getByRole('radio', { name: startsWith(t('accountTypes.cash')) }).click();
  const form = page.getByRole('form', { name: t('accounts.newAccount'), exact: true });
  await form.getByLabel(t('accounts.name'), { exact: true }).fill('Contanti in tasca');
  await form.getByRole('button', { name: t('common.create') }).click();
  await expect(page).toHaveURL(/\/accounts\?a=/);

  await page.goto('/home');
  await expect(start).toContainText(t('home.startProgress', { done: 1, count: 4 }));
  // The done step names the account.
  await expect(start).toContainText(t('home.stepAccountDone', { name: 'Contanti in tasca' }));

  await member.context.close();
});

test('Home: «Nascondi» hides «Per iniziare» once two steps are done', async ({ browser, t }) => {
  const member = await createMember(browser, t, {
    name: 'Nascondi',
    email: 'empty-home-hide@e2e.test',
  });
  const { page } = member;
  // The onboarding made the account; the first expense is the second step.
  await addTransaction(page, t, {
    amount: '8',
    description: 'Caffè',
    category: t('seed.restaurants'),
  });

  await page.goto('/home');
  const start = page.getByRole('region', { name: t('home.startTitle') });
  await expect(start).toContainText(t('home.startProgress', { done: 2, count: 4 }));
  await start.getByRole('button', { name: t('home.startHide') }).click();
  await expect(start).toHaveCount(0);

  // The choice stays in this browser.
  await page.reload();
  await expect(page.getByRole('link', { name: t('home.allTransactions') })).toBeVisible();
  await expect(start).toHaveCount(0);

  await member.context.close();
});

test('Transactions: with none, the empty state opens the composer for the first expense', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Prima spesa',
    email: 'empty-quick-add@e2e.test',
  });
  const { page } = member;

  await page.goto('/transactions');
  await page.waitForLoadState('networkidle');
  // No facets, no summary of zeros and no search above the first expense.
  await expect(page.getByRole('heading', { name: t('transactions.empty') })).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveCount(0);
  await expect(page.getByTestId('facet-kind-all')).toHaveCount(0);
  await expect(page.getByRole('link', { name: t('transactions.importCsv') })).toHaveAttribute(
    'href',
    '/profile/import',
  );

  await page.getByRole('button', { name: t('transactions.quickAddTitle') }).click();
  const amount = page.getByRole('textbox', { name: t('web.composer.amount') });
  await expect(amount).toBeFocused();
  await amount.fill('12,50');
  await page.locator('form [aria-haspopup]').first().click();
  await page
    .getByRole('radiogroup', { name: t('web.composer.category') })
    .getByRole('radio', { name: t('seed.restaurants'), exact: true })
    .click();
  await amount.press('Enter');

  // The new row takes the place of the empty state.
  await expect(page.getByRole('heading', { name: t('transactions.empty') })).toHaveCount(0);
  await expect(page.locator('[data-tx-list] [data-select-id]').first()).toContainText(money(-1250));

  await member.context.close();
});

test('Transactions: a search with no result in the period lists the periods that match', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Ricerca',
    email: 'empty-no-results@e2e.test',
    seed: true,
  });
  const { page } = member;
  const ledger = await readLedger(member);
  const month = monthOf(ledger.today);

  // A description that no row of this period matches, but a row of another one does. The search
  // also reads the category and the account names, and matches a part of a word: check them all.
  const names = new Map(
    [...ledger.categories, ...ledger.accounts].map((row) => [row.id, row.name.toLowerCase()]),
  );
  const haystacks = ledger.transactions
    .filter((tx) => tx.date >= month.start && tx.date <= month.end)
    .map((tx) =>
      [tx.description, tx.categoryId, tx.accountId, tx.toAccountId]
        .map((part, index) =>
          index === 0 ? (part ?? '').toLowerCase() : part === null ? '' : (names.get(part) ?? ''),
        )
        .join(' '),
    );
  const elsewhere = ledger.transactions
    .filter((tx) => tx.date < month.start || tx.date > month.end)
    .map((tx) => tx.description.toLowerCase())
    .find(
      (description) =>
        description.length > 2 && !haystacks.some((haystack) => haystack.includes(description)),
    );
  expect(elsewhere).toBeDefined();

  await page.goto(`/transactions?q=${encodeURIComponent(elsewhere ?? '')}`);
  const main = page.getByRole('main');
  await expect(
    main.getByText(literal(t('transactions.noResultsIn', { period: '' }).trim())),
  ).toBeVisible();
  const periods = main.locator('a[href*="q="]').filter({ hasText: /\d/ });
  await expect(periods.first()).toBeVisible();
  await expect(periods.first()).toHaveAttribute('href', /p=/);

  // The matches themselves are listed under their period, and each one opens in its own period.
  const pattern = new RegExp(literal(elsewhere ?? '').source, 'i');
  const match = main.locator('a[href*="t="]').filter({ hasText: pattern }).first();
  await expect(match).toHaveAttribute('href', /p=/);
  await match.click();
  await expect(page).toHaveURL(/t=/);
  await expect(page.locator('[data-tx-list]').getByRole('form')).toBeVisible();
  await page.goto(`/transactions?q=${encodeURIComponent(elsewhere ?? '')}`);

  // The link opens a period that holds the rows, and the search stays on.
  const target = (await periods.first().getAttribute('href'))?.match(/[?&]p=([\d-]+)/)?.[1] ?? '';
  await periods.first().click();
  await expect(page).toHaveURL(new RegExp(`[?&]p=${target}`));
  await expect(page).toHaveURL(/q=/);
  // The rows of that period, with the match: not the lead of «altri periodi», which says the query as typed.
  await expect(page.locator('[data-tx-list]').getByText(pattern).first()).toBeVisible();

  await member.context.close();
});

test('Statistics: an empty period offers the first row and points to the nearest one with data', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Periodo vuoto',
    email: 'empty-stats@e2e.test',
    seed: true,
  });
  const { page } = member;
  const ledger = await readLedger(member);

  const first = ledger.transactions.map((tx) => tx.date).sort()[0] ?? ledger.today;
  const before = previousMonth(monthOf(first));
  expect(shiftDate(before.end, 1)).toBe(monthOf(first).start);

  await page.goto(`/stats?p=${before.start}`);
  const empty = page.getByRole('heading', {
    level: 2,
    name: literal(t('stats.emptyPeriod', { period: '' }).trim()),
  });
  await expect(empty).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: t('stats.recordExpense') })).toBeVisible();
  await expect(main.getByRole('link', { name: t('transactions.importCsv') })).toHaveAttribute(
    'href',
    '/profile/import',
  );
  const link = main.getByRole('link', {
    name: literal(t('stats.goToPeriod', { period: '' }).trim()),
  });
  await expect(link).toBeVisible();

  await link.click();
  await expect(page).toHaveURL(new RegExp(`p=${monthOf(first).start}`));
  await expect(empty).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: t('stats.whereTitle'), exact: true }),
  ).toBeVisible();

  await member.context.close();
});

test('Accounts: a member with none picks a type, and the form opens with it', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Senza conti',
    email: 'empty-accounts@e2e.test',
  });
  const { page } = member;
  await archiveMainAccount(page, t);

  await expect(page.getByRole('heading', { name: t('accounts.whichType') })).toBeVisible();
  const tiles = page.getByRole('main').locator('a[href*="?new&type="]');
  await expect(tiles).toHaveCount(6);
  const tile = tiles.nth(1);
  // The tile is the type's name and one line about it; the form names only the type.
  const label = (await tile.locator('b').innerText()).trim();
  await tile.click();

  // The form opens on that type: its chip names it.
  const form = page.getByRole('form', { name: t('accounts.newAccount'), exact: true });
  await expect(form).toContainText(label);

  await member.context.close();
});

test('Budgets: a member with spending and no budget gets suggestions, each one a click from its form', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Senza budget',
    email: 'empty-budgets@e2e.test',
    seed: true,
  });
  const { page } = member;
  const ledger = await readLedger(member);
  expect(ledger.budgets.length).toBeGreaterThan(0);

  // The seed has budgets: delete them through the page.
  await page.goto('/profile/budgets');
  await page.waitForLoadState('networkidle');
  const budgetRow = (name: string) =>
    page
      .getByRole('main')
      .getByRole('button')
      .filter({ has: page.getByText(name, { exact: true }) });
  for (const budget of ledger.budgets) {
    await budgetRow(budget.name).click();
    await page
      .getByRole('form', { name: t('budgets.editBudget') })
      .getByRole('button', { name: t('budgets.deleteBudget') })
      .click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: t('common.delete'), exact: true })
      .click();
    await expect(page).toHaveURL(/\/profile\/budgets$/);
    await expect(budgetRow(budget.name)).toHaveCount(0);
  }

  const main = page.getByRole('main');
  await expect(main.getByText(t('budgets.suggestTitle'))).toBeVisible();
  // «Crea» opens the form in place of the list, with the suggestion's category and amount (in the URL too).
  await main
    .getByRole('button', { name: t('budgets.create'), exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/profile\/budgets\?new&category=[^&]+&amount=\d+$/);
  const link = new URL(page.url()).searchParams;
  const categoryId = link.get('category');
  const amount = Number(link.get('amount'));
  expect(amount).toBeGreaterThan(0);
  const category = ledger.categories.find((row) => row.id === categoryId);
  expect(category).toBeDefined();

  const form = page.getByRole('form', { name: t('budgets.newBudget') });
  await expect(
    form.getByRole('radio', { name: category?.name ?? '', exact: true }),
  ).toHaveAttribute('aria-checked', 'true');
  // The suggestion's figure, in the form's own buffer.
  await expect(form.getByRole('textbox', { name: t('budgets.limitLabel') })).toHaveValue(
    minorToAmountBuffer(amount, getCurrency(ledger.currency as CurrencyCode).minorDigits),
  );

  await member.context.close();
});
