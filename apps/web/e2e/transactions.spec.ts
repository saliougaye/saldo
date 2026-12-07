import type { Page } from '@playwright/test';
import { plural } from '@saldo/i18n';
import { expect, test } from './fixtures';
import { addTransaction } from './support/ledger';
import {
  categoryFamily,
  inRange,
  type LedgerTransaction,
  monthOf,
  previousMonth,
  readLedger,
  sum,
} from './support/ledgerRows';
import { createMember } from './support/members';
import {
  appLocale,
  createExpense,
  dayHeading,
  daySection,
  moneyFormatter,
  txRow,
} from './support/txPage';

/** Every row of the list (the days and an open «In arrivo»): a button that opens its edit form. */
const ROWS = '[data-tx-list] [data-select-id]';

/** The facet column, the list and the keys answer once the page has hydrated: a key before that is lost. */
async function open(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.waitForLoadState('networkidle');
}

/** «Oggi», «−12,50 €»: the signed net of a day, as `dayNet` of core adds it up. */
function dayNet(rows: readonly LedgerTransaction[]): number {
  let net = 0;
  for (const tx of rows) {
    if (tx.kind === 'transfer' || tx.excludeFromTotals) continue;
    net += tx.kind === 'income' ? tx.amount : -tx.amount;
  }
  return net;
}

test.describe('seeded account', () => {
  test('a closed month groups its rows by day, newest first, with the net of each day', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Giorni',
      email: 'tx-days@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const money = moneyFormatter(ledger, lang);
    const month = previousMonth(monthOf(ledger.today));
    const rows = ledger.transactions.filter((tx) => inRange(tx.date, month));

    const byDay = new Map<string, LedgerTransaction[]>();
    for (const tx of rows) byDay.set(tx.date, [...(byDay.get(tx.date) ?? []), tx]);
    const days = [...byDay.keys()].sort().reverse();
    expect(days.length).toBeGreaterThan(10);

    await open(page, `/transactions?p=${month.start}`);

    // One section per day, in order: this also proves that no day is missing or repeated.
    const sections = page.locator('[data-tx-list] section[aria-label]');
    await expect(sections).toHaveCount(days.length);
    expect(await sections.evaluateAll((nodes) => nodes.map((node) => node.ariaLabel))).toEqual(
      days.map((date) => dayHeading(date, ledger.today, t, lang)),
    );

    for (const date of days) {
      const dayRows = byDay.get(date) ?? [];
      const section = daySection(page, dayHeading(date, ledger.today, t, lang));
      const net = dayNet(dayRows);
      const head = section.locator(':scope > div').first();
      if (net === 0) await expect(head).not.toContainText(money(0));
      else await expect(head).toContainText(money(net, 'always'));
      await expect(section.locator('[data-select-id]')).toHaveCount(dayRows.length);
    }

    // The summary line counts every row, transfers included, and adds up each side.
    const spent = sum(rows.filter((tx) => tx.kind === 'expense'));
    const earned = sum(rows.filter((tx) => tx.kind === 'income'));
    const line = plural(
      t,
      lang,
      earned > 0 ? 'transactions.filteredTotalMixed' : 'transactions.filteredTotal',
      rows.length,
      { spent: money(spent), income: money(earned) },
    );
    await expect(page.getByText(line, { exact: true })).toBeVisible();
    await member.context.close();
  });

  test('«In arrivo» folds the rows dated ahead and opens on a click', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Arrivo',
      email: 'tx-upcoming@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const money = moneyFormatter(ledger, lang);
    // The seed writes two one-off expenses dated ahead, inside this month, and its series can add an
    // occurrence ahead (the salary, an income): «In arrivo» stops at the end of the period.
    const { end } = monthOf(ledger.today);
    test.skip(ledger.today === end, 'nothing is dated ahead inside the period on its last day');
    const ahead = ledger.transactions.filter((tx) => tx.date > ledger.today && tx.date <= end);
    expect(ahead.length).toBeGreaterThanOrEqual(2);

    await open(page, '/transactions');
    const fold = page.getByRole('button', { name: new RegExp(t('transactions.upcoming')) });
    await expect(fold).toContainText(plural(t, lang, 'transactions.upcomingCount', ahead.length));
    await expect(fold).toHaveAttribute('aria-expanded', 'false');
    for (const tx of ahead) await expect(page.getByTestId(`tx-row-${tx.id}`)).toHaveCount(0);

    await fold.click();
    await expect(fold).toHaveAttribute('aria-expanded', 'true');
    for (const tx of ahead) {
      const row = page.getByTestId(`tx-row-${tx.id}`);
      await expect(row).toBeVisible();
      await expect(row).toContainText(
        tx.kind === 'income' ? money(tx.amount, 'always') : money(-tx.amount),
      );
    }

    await fold.click();
    for (const tx of ahead) await expect(page.getByTestId(`tx-row-${tx.id}`)).toHaveCount(0);
    await member.context.close();
  });

  test('a facet narrows the list, the other facets follow, and the URL keeps it', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Filtri',
      email: 'tx-filters@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const money = moneyFormatter(ledger, lang);
    const month = previousMonth(monthOf(ledger.today));
    const rows = ledger.transactions.filter((tx) => inRange(tx.date, month));
    const list = page.locator(ROWS);

    // A category covers its children: «Spesa» holds the supermarket and the bakery.
    const groceries = ledger.categories.find(
      (category) => category.id === 'seed-category-groceries',
    );
    if (groceries === undefined) throw new Error('the seed has no groceries');
    const family = new Set(categoryFamily(ledger, groceries.id));
    const grocery = rows.filter((tx) => tx.categoryId !== null && family.has(tx.categoryId));
    expect(grocery.length).toBeGreaterThan(0);
    // The account with the most rows of the month: its count changes with the category.
    const touches = (tx: LedgerTransaction, id: string) =>
      tx.accountId === id || tx.toAccountId === id;
    const account = [...ledger.accounts].sort(
      (a, b) =>
        rows.filter((tx) => touches(tx, b.id)).length -
        rows.filter((tx) => touches(tx, a.id)).length,
    )[0];
    if (account === undefined) throw new Error('the seed has no account');
    const accountCount = page.getByTestId(`facet-account-${account.id}`).locator('span').last();

    await open(page, `/transactions?p=${month.start}`);
    await expect(list).toHaveCount(rows.length);
    await expect(accountCount).toHaveText(
      String(rows.filter((tx) => touches(tx, account.id)).length),
    );

    const facet = page.getByTestId(`facet-category-${groceries.id}`);
    if (!(await facet.isVisible())) await page.getByTestId('facet-show-all').click();
    const amount = money(sum(grocery));
    await expect(facet).toContainText(amount);
    await facet.click();
    await expect(facet).toHaveAttribute('aria-pressed', 'true');
    await expect(list).toHaveCount(grocery.length);
    // The chosen facet keeps its own figure; the others count what the category leaves.
    await expect(facet).toContainText(amount);
    await expect(accountCount).toHaveText(
      String(grocery.filter((tx) => touches(tx, account.id)).length),
    );
    await expect(
      page.getByText(
        plural(t, lang, 'transactions.filteredTotal', grocery.length, { spent: amount }),
        { exact: true },
      ),
    ).toBeVisible();

    // The URL carries the filter, and a reload keeps it.
    await expect(page).toHaveURL(new RegExp(`category=${groceries.id}`));
    await page.reload();
    await expect(list).toHaveCount(grocery.length);

    // The token's ✕ takes the filter off.
    await page
      .getByRole('button', { name: t('transactions.removeFilter', { name: groceries.name }) })
      .click();
    await expect(list).toHaveCount(rows.length);
    await expect(page).not.toHaveURL(/category=/);

    // «Azzera» clears several filters at once.
    await page.getByTestId('facet-kind-expense').check();
    await facet.click();
    await expect(list).toHaveCount(grocery.filter((tx) => tx.kind === 'expense').length);
    await page
      .locator('[data-tx-list]')
      .getByRole('button', { name: t('common.reset') })
      .click();
    await expect(list).toHaveCount(rows.length);
    await expect(page.getByTestId('facet-kind-all')).toBeChecked();
    await member.context.close();
  });

  test('`/` goes to the search, and the search marks what it found in the title', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Ricerca',
      email: 'tx-search@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const month = previousMonth(monthOf(ledger.today));
    const search = 'esselunga';
    const hits = ledger.transactions.filter(
      (tx) => inRange(tx.date, month) && tx.description.toLowerCase().includes(search),
    );
    expect(hits.length).toBeGreaterThan(0);

    await open(page, `/transactions?p=${month.start}`);
    await expect(page.locator(ROWS).first()).toBeVisible();
    await page.keyboard.press('/');
    const field = page.getByRole('searchbox', { name: t('common.search'), exact: true });
    await expect(field).toBeFocused();
    await page.keyboard.type(search);
    await expect(page.locator(ROWS)).toHaveCount(hits.length);
    await expect(page.locator(`${ROWS} mark`).first()).toHaveText(new RegExp(`^${search}$`, 'i'));
    // The URL follows after a pause.
    await expect(page).toHaveURL(new RegExp(`q=${search}`));

    // ↵ leaves the field for the first row; Esc in the field leaves it too.
    await page.keyboard.press('Enter');
    await expect(page.locator(ROWS).first()).toBeFocused();
    await field.focus();
    await page.keyboard.press('Escape');
    await expect(field).not.toBeFocused();
    await member.context.close();
  });

  test('the keyboard walks the rows, opens one in place and closes it again', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Tasti',
      email: 'tx-keys@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    // A closed month: no «In arrivo», so every row in the DOM is on screen.
    const month = previousMonth(monthOf(ledger.today));
    await open(page, `/transactions?p=${month.start}`);
    const rows = page.locator(ROWS);
    await expect(rows.nth(1)).toBeVisible();

    await page.keyboard.press('ArrowDown');
    await expect(rows.first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(rows.nth(1)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(rows.first()).toBeFocused();
    await page.keyboard.press('j');
    await expect(rows.nth(1)).toBeFocused();
    await page.keyboard.press('k');
    await expect(rows.first()).toBeFocused();

    const id = await rows.first().getAttribute('data-select-id');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`[?&]t=${id}`));
    const form = page.locator('[data-tx-list]').getByRole('form');
    await expect(form).toBeVisible();
    await expect(form.getByLabel(t('txForm.amount'))).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(form).toHaveCount(0);
    await expect(page).not.toHaveURL(/[?&]t=/);
    await expect(page.locator(`[data-select-id="${id}"]`)).toBeFocused();

    // A closed period has no composer: N opens the full form.
    await page.keyboard.press('n');
    await expect(page.getByRole('dialog', { name: t('txForm.newTitle') })).toBeVisible();
    await expect(page).toHaveURL(/[?&]new/);

    // In the current period, N opens the composer over the list.
    await open(page, '/transactions');
    await expect(page.locator(ROWS).first()).toBeVisible();
    await page.locator('body').press('n');
    await expect(page.getByRole('textbox', { name: t('web.composer.amount') })).toBeFocused();
    await member.context.close();
  });

  test('on the phone, «Filtri» is a sheet and a row opens its form in a sheet', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Telefono',
      email: 'tx-phone@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const month = previousMonth(monthOf(ledger.today));
    const rows = ledger.transactions.filter((tx) => inRange(tx.date, month));
    const expenses = rows.filter((tx) => tx.kind === 'expense');

    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, `/transactions?p=${month.start}`);
    await expect(page.locator(ROWS)).toHaveCount(rows.length);

    await page.getByRole('button', { name: t('transactions.filters'), exact: true }).click();
    const sheet = page.getByRole('dialog', { name: t('transactions.filters') });
    await expect(sheet).toBeVisible();
    const show = (count: number) =>
      sheet.getByRole('button', { name: plural(t, lang, 'transactions.showItems', count) });
    await expect(show(rows.length)).toBeVisible();
    await sheet.getByTestId('facet-kind-expense').check();
    await expect(show(expenses.length)).toBeVisible();
    await show(expenses.length).click();
    await expect(sheet).toBeHidden();
    await expect(page.locator(ROWS)).toHaveCount(expenses.length);
    await expect(
      page.getByRole('button', { name: plural(t, lang, 'transactions.filtersCount', 1) }),
    ).toBeVisible();

    await page.locator(ROWS).first().click();
    const editor = page.getByRole('dialog', { name: t('txForm.editTitle') });
    await expect(editor).toBeVisible();
    await expect(editor.getByLabel(t('txForm.amount'))).toBeVisible();
    await member.context.close();
  });

  test('`?t=` of a row of another period opens its form in a dialog', async ({ browser, t }) => {
    const member = await createMember(browser, t, {
      name: 'Altrove',
      email: 'tx-elsewhere@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const month = previousMonth(monthOf(ledger.today));
    const target = ledger.transactions.find(
      (tx) => inRange(tx.date, month) && tx.kind === 'expense' && tx.description !== '',
    );
    if (target === undefined)
      throw new Error('the seed has no expense with a description last month');

    // REGRESSION: the MCP's link (`?t={id}`, no `p=`) lists the current period, which does not hold the
    // row, and the page opened nothing.
    await open(page, `/transactions?t=${target.id}`);
    const dialog = page.getByRole('dialog', { name: t('txForm.editTitle') });
    const form = dialog.getByRole('form', {
      name: t('transactions.editRow', { name: target.description }),
    });
    await expect(form).toBeVisible();
    await expect(form.getByLabel(t('txForm.descriptionExpense'))).toHaveValue(target.description);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page).not.toHaveURL(/[?&]t=/);
    await member.context.close();
  });
});

test.describe('own rows', () => {
  test('a row opens its form in place, and a save shows at once in the list and on Home', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Scrittura',
      email: 'tx-crud@e2e.test',
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const money = moneyFormatter(ledger, lang);

    const id = await createExpense(page, t, {
      amount: '12,50',
      description: 'Pranzo di prova',
      category: t('seed.restaurants'),
    });
    const day = daySection(page, dayHeading(ledger.today, ledger.today, t, lang));
    const row = page.getByTestId(`tx-row-${id}`);
    await expect(day.getByTestId(`tx-row-${id}`)).toContainText(money(-1250));

    await row.click();
    await expect(page).toHaveURL(new RegExp(`[?&]t=${id}`));
    const form = page.getByRole('form', {
      name: t('transactions.editRow', { name: 'Pranzo di prova' }),
    });
    await expect(form.getByLabel(t('txForm.amount'))).toBeFocused();
    await form.getByLabel(t('txForm.amount')).fill('20');
    await form.getByLabel(t('txForm.descriptionExpense')).fill('Cena di prova');
    await expect(form.getByText(t('transactions.unsaved'), { exact: true })).toBeVisible();
    await page.keyboard.press('ControlOrMeta+Enter');

    await expect(form).toHaveCount(0);
    await expect(row).toContainText('Cena di prova');
    await expect(row).toContainText(money(-2000));
    await expect(day.locator(':scope > div').first()).toContainText(money(-2000, 'always'));
    await expect(
      page.getByRole('status').filter({ hasText: t('transactions.changesSaved') }),
    ).toBeVisible();

    // REGRESSION: the form opened again on the cached values before the save (12,50), said «Modifiche non
    // salvate» once the refetch came, and ⌘↵ wrote the old values back.
    await row.click();
    const again = page.getByRole('form', {
      name: t('transactions.editRow', { name: 'Cena di prova' }),
    });
    await expect(again.getByLabel(t('txForm.amount'))).toHaveValue(/^20/);
    await expect(again.getByLabel(t('txForm.descriptionExpense'))).toHaveValue('Cena di prova');
    await expect(again.getByText(t('transactions.unsaved'), { exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(again).toHaveCount(0);

    await page.goto('/home');
    // No income: the big figure of Home is what is spent.
    await expect(page.getByTestId('home-remaining')).toContainText(money(2000));
    await member.context.close();
  });

  test('the palette changes the list while Transactions is open', async ({ browser, t }) => {
    const member = await createMember(browser, t, {
      name: 'Tavolozza',
      email: 'tx-palette@e2e.test',
    });
    const { page } = member;
    await createExpense(page, t, {
      amount: '4',
      description: 'Gelato al pistacchio',
      category: t('seed.restaurants'),
    });
    await createExpense(page, t, {
      amount: '11',
      description: 'Pranzo in ufficio',
      category: t('seed.restaurants'),
    });
    await open(page, '/transactions');
    await expect(txRow(page, 'Pranzo in ufficio')).toBeVisible();

    // REGRESSION: a link to the period on screen changed the address bar and left the list as it was.
    const palette = page.getByRole('dialog', { name: t('web.search.title') });
    const field = palette.getByRole('combobox', { name: t('web.search.title') });
    await page.keyboard.press('ControlOrMeta+k');
    await field.fill('Gelato');
    await palette
      .getByRole('option', { name: t('web.search.seeAll', { query: 'Gelato' }) })
      .click();
    await expect(page).toHaveURL(/[?&]q=Gelato/);
    await expect(page.getByRole('searchbox', { name: t('common.search') })).toHaveValue('Gelato');
    await expect(txRow(page, 'Pranzo in ufficio')).toHaveCount(0);
    await expect(txRow(page, 'Gelato al pistacchio')).toBeVisible();

    // A hit of this period opens its row, with the list of the period around it.
    await page.keyboard.press('ControlOrMeta+k');
    await field.fill('Pranzo in ufficio');
    await palette.getByRole('option', { name: /^Pranzo in ufficio/ }).click();
    await expect(page).toHaveURL(/[?&]t=/);
    await expect(
      page
        .locator('[data-tx-list]')
        .getByRole('form', { name: t('transactions.editRow', { name: 'Pranzo in ufficio' }) }),
    ).toBeVisible();
    await expect(page.getByRole('searchbox', { name: t('common.search') })).toHaveValue('');
    await expect(txRow(page, 'Gelato al pistacchio')).toBeVisible();
    await member.context.close();
  });

  test('a delete leaves at once, and «Annulla» brings the row back', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Annulla',
      email: 'tx-undo@e2e.test',
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const money = moneyFormatter(ledger, appLocale(locale));

    const id = await createExpense(page, t, {
      amount: '8',
      description: 'Caffè di prova',
      category: t('seed.restaurants'),
    });
    const row = page.getByTestId(`tx-row-${id}`);
    await row.click();
    // No question: the row leaves, and the toast offers «Annulla».
    await page
      .getByRole('form', { name: t('transactions.editRow', { name: 'Caffè di prova' }) })
      .getByRole('button', { name: t('common.delete'), exact: true })
      .click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(row).toHaveCount(0);
    // The shell has its own status element (the navigation bar's «Loading…»): find the toast by its text.
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: t('transactions.deleted', { name: 'Caffè di prova' }) }),
    ).toBeVisible();

    await page.getByRole('button', { name: t('common.undo') }).click();
    await expect(row).toContainText(money(-800));
    await page.goto('/home');
    // No income: the big figure of Home is what is spent.
    await expect(page.getByTestId('home-remaining')).toContainText(money(800));
    await member.context.close();
  });

  test('a delete gives the focus to the next row, and two quick deletes keep their own «Annulla»', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Doppia',
      email: 'tx-two-deletes@e2e.test',
    });
    const { page } = member;
    const titles = new Map<string, string>();
    for (const description of ['Spesa uno', 'Spesa due', 'Spesa tre']) {
      const id = await createExpense(page, t, {
        amount: '3',
        description,
        category: t('seed.restaurants'),
      });
      titles.set(id, description);
    }
    await open(page, '/transactions');
    const ids = await page
      .locator(ROWS)
      .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-select-id') ?? ''));
    expect(ids).toHaveLength(3);
    const [top = '', middle = '', bottom = ''] = ids;
    const row = (id: string) => page.locator(`${ROWS}[data-select-id="${id}"]`);
    const remove = async (id: string) => {
      await row(id).click();
      await page
        .getByRole('form', { name: t('transactions.editRow', { name: titles.get(id) ?? '' }) })
        .getByRole('button', { name: t('common.delete'), exact: true })
        .click();
    };

    // The deleted row's place goes to the next row: the focus does not fall to the page.
    await remove(middle);
    await expect(row(middle)).toHaveCount(0);
    await expect(row(bottom)).toBeFocused();

    // Two deletes one after the other: both rows leave, and the second toast's «Annulla» brings back
    // only the second row.
    await remove(top);
    await remove(bottom);
    await expect(row(top)).toHaveCount(0);
    await expect(row(bottom)).toHaveCount(0);
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: t('transactions.deleted', { name: titles.get(bottom) ?? '' }) }),
    ).toBeVisible();
    await page.getByRole('button', { name: t('common.undo') }).click();
    await expect(row(bottom)).toBeVisible();
    await expect(row(top)).toHaveCount(0);

    // The server agrees.
    await open(page, '/transactions');
    await expect(page.locator(ROWS)).toHaveCount(1);
    await expect(row(bottom)).toBeVisible();
    await member.context.close();
  });

  test('saving a transaction that moved since it was opened shows the conflict', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Conflitto',
      email: 'tx-conflict@e2e.test',
    });
    const first = member.page;
    const id = await createExpense(first, t, {
      amount: '30',
      description: 'Bolletta di prova',
      category: t('seed.utilities'),
    });

    // The same transaction, open in two tabs of the same session.
    const second = await member.context.newPage();
    await open(first, `/transactions?t=${id}`);
    await open(second, `/transactions?t=${id}`);
    const description = t('txForm.descriptionExpense');
    const firstField = first.locator('[data-tx-list] form').getByLabel(description);
    const secondField = second.locator('[data-tx-list] form').getByLabel(description);
    await expect(firstField).toBeVisible();
    await expect(secondField).toBeVisible();

    await firstField.fill('Bolletta del primo');
    await first.keyboard.press('ControlOrMeta+Enter');
    await expect(first.getByTestId(`tx-row-${id}`)).toContainText('Bolletta del primo');

    await secondField.fill('Bolletta del secondo');
    await second.keyboard.press('ControlOrMeta+Enter');
    // The form opens again on what was typed, and says why the save did not happen.
    await expect(
      second.getByRole('alert').filter({ hasText: t('web.form.error_conflict') }),
    ).toBeVisible();
    await expect(secondField).toHaveValue('Bolletta del secondo');

    // The server holds the first save.
    await open(second, `/transactions?t=${id}`);
    await expect(secondField).toHaveValue('Bolletta del primo');
    await member.context.close();
  });

  test('a form with changes keeps its version: a newer save elsewhere answers conflict', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Versione',
      email: 'tx-version@e2e.test',
    });
    const first = member.page;
    const ledger = await readLedger(member);
    const money = moneyFormatter(ledger, appLocale(locale));
    const id = await createExpense(first, t, {
      amount: '12',
      description: 'Spesa contesa',
      category: t('seed.restaurants'),
    });

    // The first tab opens the row and changes the amount.
    await open(first, `/transactions?t=${id}`);
    const firstForm = first.locator('[data-tx-list] form');
    await firstForm.getByLabel(t('txForm.amount')).fill('15');
    await expect(firstForm.getByText(t('transactions.unsaved'), { exact: true })).toBeVisible();

    // A second tab saves another change to the same row.
    const second = await member.context.newPage();
    await open(second, `/transactions?t=${id}`);
    const secondForm = second.locator('[data-tx-list] form');
    await secondForm.getByLabel(t('txForm.descriptionExpense')).fill('Spesa del secondo');
    await second.keyboard.press('ControlOrMeta+Enter');
    await expect(second.getByTestId(`tx-row-${id}`)).toContainText('Spesa del secondo');

    // The first tab refetches its form, as any write does (a new tag invalidates the finance routers):
    // the newer version arrives under the changed form.
    const refetched = first.waitForResponse(
      (response) => response.url().includes('transactions.form') && response.ok(),
    );
    const tagInput = firstForm.getByPlaceholder(t('web.composer.newTagPlaceholder'));
    await tagInput.fill('contesa');
    await tagInput.press('Enter');
    await refetched;
    // The same refresh brings the new tag to the facets; two frames let React draw the newer form.
    await expect(
      first.getByRole('complementary').getByText('#contesa', { exact: true }),
    ).toBeVisible();
    await first.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );

    // REGRESSION: the save sent the newer version and overwrote the second tab's change in silence.
    await first.keyboard.press('ControlOrMeta+Enter');
    await expect(
      first.getByRole('alert').filter({ hasText: t('web.form.error_conflict') }),
    ).toBeVisible();
    await expect(first.locator('[data-tx-list] form').getByLabel(t('txForm.amount'))).toHaveValue(
      /^15/,
    );

    // The server holds the second tab's save.
    const fresh = await member.context.newPage();
    await open(fresh, '/transactions');
    await expect(txRow(fresh, 'Spesa del secondo')).toContainText(money(-1200));
    await member.context.close();
  });

  test('`?new` opens the full form, which adds the row and closes', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Nuova',
      email: 'tx-new@e2e.test',
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const money = moneyFormatter(ledger, appLocale(locale));

    // «Annulla» closes it and takes `new` out of the URL.
    await open(page, '/transactions?new');
    const dialog = page.getByRole('dialog', { name: t('txForm.newTitle') });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: t('common.cancel'), exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/transactions$/);

    await addTransaction(page, t, {
      amount: '7',
      description: 'Spesa dal modulo',
      category: t('seed.restaurants'),
    });
    await expect(txRow(page, 'Spesa dal modulo')).toContainText(money(-700));
    await member.context.close();
  });
});
