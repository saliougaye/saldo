import type { Locator, Page, Route } from '@playwright/test';
import type { CurrencyCode } from '@saldo/core';
import {
  type AppLocale,
  formatDayMonth,
  formatMajor,
  formatPeriodRange,
  formatWeekday,
  plural,
  type Translate,
} from '@saldo/i18n';
import { expect, test } from './fixtures';
import { addTransaction, money as moneyOf, startsWith } from './support/ledger';
import {
  counted,
  inRange,
  monthOf,
  previousMonth,
  readLedger,
  shiftDate,
  sum,
  summary,
} from './support/ledgerRows';
import { createMember } from './support/members';
import { appLocale, moneyFormatter, rowOf, sectionOf, statFigure } from './support/txPage';

function percentOf(part: number, whole: number): number {
  return Math.round((part / whole) * 100);
}

/** «Oggi», «Ieri», or the weekday with a capital letter: the title of a day of the Home list. */
function dayTitle(date: string, today: string, t: Translate, lang: AppLocale): string {
  if (date === today) return t('txForm.today');
  if (date === shiftDate(today, -1)) return t('txForm.yesterday');
  const weekday = formatWeekday(date, lang);
  return weekday.charAt(0).toLocaleUpperCase(lang) + weekday.slice(1);
}

/**
 * The big figure of Home: what is left, or what is spent while the period has no income
 * (`home.spentInPeriod`).
 */
function homeFigureOf(income: number, spent: number): number {
  return income === 0 ? spent : income - spent;
}

/** A catalog sentence as the page shows it: the `<b>` tags are elements, not text. */
function plain(text: string): string {
  return text.replace(/<\/?b>/g, '');
}

/** The composer's chips that open a popover, in their order: category, account, date, tag. */
function composerChip(page: Page, index: 0 | 1 | 2 | 3): Locator {
  return page.locator('form [aria-haspopup]').nth(index);
}

test.describe('Home', () => {
  test('shows what is left, the calendar and the list', async ({ browser, t, locale }) => {
    const member = await createMember(browser, t, {
      name: 'Casa',
      email: 'home-summary@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const money = moneyFormatter(ledger, lang);
    const month = monthOf(ledger.today);
    const { income, spent } = summary(ledger, month);
    const rows = counted(ledger, month);

    await page.goto('/home');
    await expect(page.getByTestId('home-remaining')).toContainText(
      money(homeFigureOf(income, spent)),
    );

    // The newest day with an expense: its cell carries the spend, in whole units.
    const day = [...new Set(rows.filter((tx) => tx.kind === 'expense').map((tx) => tx.date))]
      .sort()
      .at(-1);
    expect(day).toBeDefined();
    const daySpent = sum(rows.filter((tx) => tx.kind === 'expense' && tx.date === day));
    const date = `${formatWeekday(day ?? '', lang)} ${formatDayMonth(day ?? '', lang)}`;
    const cell = page.getByRole('button', {
      name: t('home.daySpent', { date, amount: money(daySpent) }),
      exact: true,
    });
    await expect(cell).toBeVisible();
    await expect(cell).toContainText(
      formatMajor(daySpent, ledger.currency as CurrencyCode, lang, 'never'),
    );

    // The newest day of the list, with its net: income less expenses, transfers left out.
    const newest =
      rows
        .map((tx) => tx.date)
        .sort()
        .at(-1) ?? ledger.today;
    const net =
      sum(rows.filter((tx) => tx.date === newest && tx.kind === 'income')) -
      sum(rows.filter((tx) => tx.date === newest && tx.kind === 'expense'));
    const group = page.getByRole('region', {
      name: dayTitle(newest, ledger.today, t, lang),
      exact: true,
    });
    await expect(group).toContainText(formatDayMonth(newest, lang));
    await expect(group).toContainText(money(net, 'always'));
    await expect(page.getByRole('link', { name: t('home.allTransactions') })).toHaveAttribute(
      'href',
      '/transactions',
    );
    await member.context.close();
  });

  test('adds an expense with the popovers, and «Annulla» takes it back', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Composer',
      email: 'home-composer@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const money = moneyFormatter(ledger, lang);
    const month = monthOf(ledger.today);
    test.skip(ledger.today === month.start, 'yesterday belongs to the period before');
    const { income, spent } = summary(ledger, month);

    await page.goto('/home');
    // The composer and the calendar answer once the page has hydrated: «N» before that opens the full form.
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('home-remaining')).toContainText(
      money(homeFigureOf(income, spent)),
    );
    await page.locator('body').press('n');
    const amount = page.getByRole('textbox', { name: t('web.composer.amount') });
    await expect(amount).toBeFocused();
    await amount.fill('12,34');
    await page.getByRole('combobox', { name: t('web.composer.whereShort') }).fill('Bar del test');

    await composerChip(page, 0).click();
    await page
      .getByRole('radiogroup', { name: t('web.composer.category') })
      .getByRole('radio', { name: t('seed.restaurants'), exact: true })
      .click();
    await composerChip(page, 1).click();
    await page
      .getByRole('radiogroup', { name: t('web.composer.account') })
      .getByRole('radio', { name: startsWith(t('seed.firstAccount')) })
      .click();
    await composerChip(page, 2).click();
    await page.getByRole('button', { name: t('txForm.yesterday'), exact: true }).click();
    await expect(composerChip(page, 2)).toContainText(
      formatDayMonth(shiftDate(ledger.today, -1), lang),
    );
    await amount.press('Enter');

    const yesterday = page.getByRole('region', { name: t('txForm.yesterday'), exact: true });
    await expect(yesterday.getByText('Bar del test')).toBeVisible();
    await expect(page.getByText(t('transactions.created'), { exact: true })).toBeVisible();
    await expect(page.getByText(t('web.status.saved'), { exact: true })).toBeVisible();
    await expect(page.getByTestId('home-remaining')).toContainText(
      money(homeFigureOf(income, spent + 1234)),
    );

    await page.getByRole('button', { name: t('common.undo') }).click();
    await expect(yesterday.getByText('Bar del test')).toHaveCount(0);
    await expect(page.getByTestId('home-remaining')).toContainText(
      money(homeFigureOf(income, spent)),
    );
    await member.context.close();
  });

  test('two quick adds keep each other, and a refused one takes out only its own row', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Due righe',
      email: 'home-two-adds@e2e.test',
      seed: true,
    });
    const { page } = member;
    // Each add waits here until the test lets it reach the server.
    const held: Route[] = [];
    await page.route(/\/api\/trpc\/transactions\.save/, (route) => {
      held.push(route);
    });
    const refetches: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/trpc/') && !request.url().includes('transactions.save')) {
        refetches.push(request.url());
      }
    });

    await page.goto('/home');
    // The composer and the calendar answer once the page has hydrated: «N» before that opens the full form.
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('home-remaining')).toBeVisible();
    await page.locator('body').press('n');
    const amount = page.getByRole('textbox', { name: t('web.composer.amount') });
    const add = async (where: string) => {
      await amount.fill('1,11');
      await page.getByRole('combobox', { name: t('web.composer.whereShort') }).fill(where);
      await composerChip(page, 0).click();
      await page
        .getByRole('radiogroup', { name: t('web.composer.category') })
        .getByRole('radio', { name: t('seed.restaurants'), exact: true })
        .click();
      await amount.press('Enter');
    };
    const today = page.getByRole('region', { name: t('txForm.today'), exact: true });
    await add('Riga A');
    await expect.poll(() => held.length).toBe(1);
    await add('Riga B');
    await expect.poll(() => held.length).toBe(2);
    await expect(today.getByText('Riga A')).toBeVisible();
    await expect(today.getByText('Riga B')).toBeVisible();

    // Regression: A's refresh brought a list without B while B was still on its way.
    const before = refetches.length;
    await held[0]?.continue();
    await expect(page.getByText(t('transactions.created'), { exact: true })).toBeVisible();
    // A refresh here would start at once; give it the time to show up.
    await page.waitForTimeout(1000);
    expect(refetches.slice(before)).toEqual([]);
    await expect(today.getByText('Riga B')).toBeVisible();

    // Regression: B's refusal put back the list from before A, and A's row went with it.
    await held[1]?.abort();
    await expect(
      page.getByText(t('web.form.error_unexpected'), { exact: true }).first(),
    ).toBeVisible();
    await expect(today.getByText('Riga B')).toHaveCount(0);
    await expect(today.getByText('Riga A')).toBeVisible();
    await expect.poll(() => refetches.length).toBeGreaterThan(before);
    await expect(today.locator('a', { hasText: 'Riga A' })).toBeVisible();
    await member.context.close();
  });

  test('a chosen day filters the list and presets the date', async ({ browser, t, locale }) => {
    const member = await createMember(browser, t, {
      name: 'Giorno',
      email: 'home-day@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const month = monthOf(ledger.today);
    // A past day of this period with rows of its own.
    const day = ledger.transactions
      .map((tx) => tx.date)
      .filter((date) => date < ledger.today && inRange(date, month))
      .sort()
      .at(-1);
    test.skip(day === undefined, 'the period has no past day with rows yet');
    const chosen = day ?? '';
    const onDay = ledger.transactions.filter((tx) => tx.date === chosen);
    const name = `${dayTitle(chosen, ledger.today, t, lang).toLocaleLowerCase(lang)} ${formatDayMonth(chosen, lang)}`;

    await page.goto('/home');
    // The composer and the calendar answer once the page has hydrated: «N» before that opens the full form.
    await page.waitForLoadState('networkidle');
    const rowLinks = page.locator('a[href^="/transactions?t="]');
    await expect(rowLinks.first()).toBeVisible();
    await page.locator(`button[data-date="${chosen}"]`).click();
    await expect(page.locator(`button[data-date="${chosen}"]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(
      page.getByText(plain(t('home.onlyDay', { day: name })), { exact: true }),
    ).toBeVisible();
    await expect(rowLinks).toHaveCount(onDay.length);

    await page.locator('body').press('n');
    await expect(page.getByRole('textbox', { name: t('web.composer.amount') })).toBeFocused();
    await expect(composerChip(page, 2)).toContainText(formatDayMonth(chosen, lang));
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: t('home.allDays') }).click();
    await expect(
      page.getByText(plain(t('home.onlyDay', { day: name })), { exact: true }),
    ).toHaveCount(0);
    await expect.poll(() => rowLinks.count()).toBeGreaterThan(onDay.length);
    // Regression: the date stayed on the chosen day after «Tutti i giorni», under the generic bar text.
    await page.locator('body').press('n');
    await expect(composerChip(page, 2)).toContainText(t('txForm.today'));
    await page.keyboard.press('Escape');
    await member.context.close();
  });

  test('names the budgets at risk', async ({ browser, t }) => {
    const member = await createMember(browser, t, {
      name: 'Budget a rischio',
      email: 'home-budgets@e2e.test',
    });
    const { page } = member;
    const shopping = t('seed.shopping');
    const health = t('seed.health');
    for (const [category, limit] of [
      [shopping, '100'],
      [health, '500'],
    ] as const) {
      await page.goto('/profile/budgets?new');
      const form = page.getByRole('dialog', { name: t('budgets.newBudget') });
      await form.getByRole('button', { name: category, exact: true }).click();
      await form.getByRole('textbox', { name: t('budgets.amount') }).fill(limit);
      await form.getByRole('button', { name: t('budgets.create') }).click();
      await expect(page).toHaveURL(/\/profile\/budgets$/);
    }
    await addTransaction(page, t, { amount: '120', description: 'Scarpe', category: shopping });

    await page.goto('/home');
    const over = page.getByRole('link', { name: new RegExp(`^${shopping}`) }).filter({
      hasText: t('home.budgetOver', { amount: moneyOf(2000) }),
    });
    await expect(over).toBeVisible();
    await expect(page.getByRole('link', { name: new RegExp(`^${health}`) })).toHaveCount(0);
    await expect(page.getByRole('link', { name: t('targets.allBudgets') })).toHaveAttribute(
      'href',
      '/profile/budgets',
    );
    await member.context.close();
  });

  test('goes to a closed period without a reload', async ({ browser, t, locale }) => {
    const member = await createMember(browser, t, {
      name: 'Periodi',
      email: 'home-period@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const money = moneyFormatter(ledger, lang);
    const closed = previousMonth(monthOf(ledger.today));
    const last = summary(ledger, closed);

    await page.goto('/home');
    await expect(page.getByRole('link', { name: t('web.shell.nextPeriod') })).toHaveCount(0);
    await page.evaluate(() => {
      (window as unknown as { homeMarker: number }).homeMarker = 1;
    });
    await page.getByRole('link', { name: t('web.shell.previousPeriod') }).click();
    await expect(page).toHaveURL(new RegExp(`[?&]p=${closed.start}`));
    await expect(page.getByText(t('home.closedCycle'), { exact: true })).toBeVisible();
    await expect(
      page.getByText(t(last.income === 0 ? 'home.spentInPeriod' : 'home.leftover'), {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByTestId('home-remaining')).toContainText(money(last.income - last.spent));
    await expect(page.getByRole('textbox', { name: t('web.composer.amount') })).toHaveCount(0);
    await expect(page.locator('body').getByText(t('web.composer.bar'))).toHaveCount(0);
    // A client navigation: the page that set the marker is still the one on screen.
    expect(
      await page.evaluate(() => (window as unknown as { homeMarker?: number }).homeMarker),
    ).toBe(1);
    await member.context.close();
  });
});

/** A category card of Ripartizione: the link that holds the category's name. */
function cardOf(scope: Locator, name: string): Locator {
  // By role, not by class name: a production build hashes CSS-module names and drops the file name.
  return scope.getByRole('link').filter({ has: scope.page().getByText(name, { exact: true }) });
}

test.describe('Statistiche', () => {
  test('Ripartizione and Tag add up to the rows of a closed month', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Statistiche',
      email: 'stats-split@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const money = moneyFormatter(ledger, lang);
    // September 2026: the seed tags its one-offs there («Famiglia» twice), and its salary («Lavoro»).
    // The month before today was not enough: its «Famiglia» rows come from the seed's random draws,
    // and November 2026 has none.
    const closed = monthOf('2026-09-01');
    const rows = counted(ledger, closed);
    const parentOf = new Map(ledger.categories.map((c) => [c.id, c.parentId ?? c.id]));
    const nameOf = new Map(ledger.categories.map((c) => [c.id, c.name]));

    /** Counted amounts of one direction, rolled up to the top-level category and ranked. */
    const split = (kind: 'expense' | 'income') => {
      const amounts = new Map<string, number>();
      for (const tx of rows.filter((row) => row.kind === kind)) {
        const id = parentOf.get(tx.categoryId ?? '') ?? '';
        amounts.set(id, (amounts.get(id) ?? 0) + tx.amount);
      }
      const total = [...amounts.values()].reduce((a, b) => a + b, 0);
      const ranked = [...amounts.entries()]
        .sort(([, a], [, b]) => b - a)
        .map(([id, amount]) => ({ name: nameOf.get(id) ?? '', amount }));
      return { total, ranked };
    };

    await page.goto(`/stats?p=${closed.start}`);
    const section = sectionOf(page, t('stats.split'));

    const expenses = split('expense');
    expect(expenses.ranked.length).toBeGreaterThan(5);
    const income = split('income');
    // The closed month has income, so the loop below reads a populated income view.
    expect(income.ranked.length).toBeGreaterThan(0);
    // The figures above the split agree with it.
    await expect(statFigure(page, t('stats.expenses'))).toContainText(money(expenses.total));
    for (const { name, amount } of expenses.ranked) {
      const card = cardOf(section, name);
      await expect(card).toContainText(money(amount));
      await expect(card).toContainText(
        t('targets.percent', { value: percentOf(amount, expenses.total) }),
      );
    }
    // Biggest first.
    const first = expenses.ranked[0];
    await expect(cardOf(section, first?.name ?? '')).toBeVisible();
    const cards = section.locator('a[href*="c="]');
    await expect(cards).toHaveCount(expenses.ranked.length);
    for (const [index, row] of expenses.ranked.entries()) {
      await expect(cards.nth(index).getByText(row.name, { exact: true })).toBeVisible();
    }

    // The same month read as income.
    await section.getByRole('link', { name: t('stats.income') }).click();
    await expect(page).toHaveURL(/direction=income/);
    for (const { name, amount } of income.ranked) {
      await expect(cardOf(sectionOf(page, t('stats.split')), name)).toContainText(money(amount));
    }

    // Tag: every tag used by a counted row, with its spend, its income and how many rows carry it.
    const tagsSection = sectionOf(page, t('stats.tags'));
    const used = ledger.tags
      .map((tag) => {
        const tagged = rows.filter((tx) => tx.tagIds.includes(tag.id));
        return {
          tag,
          count: tagged.length,
          expense: sum(tagged.filter((tx) => tx.kind === 'expense')),
          income: sum(tagged.filter((tx) => tx.kind === 'income')),
        };
      })
      .filter((entry) => entry.count > 0);
    expect(used.length).toBeGreaterThanOrEqual(2);
    for (const entry of used) {
      const row = rowOf(tagsSection, entry.tag.name);
      await expect(row).toContainText(plural(t, lang, 'tags.uses', entry.count));
      if (entry.expense > 0) await expect(row).toContainText(money(entry.expense));
      if (entry.income > 0) {
        await expect(row).toContainText(money(entry.income, 'always'));
      }
    }
    const untagged = rows.filter((tx) => tx.kind === 'expense' && tx.tagIds.length === 0);
    await expect(tagsSection).toContainText(
      plural(t, lang, 'stats.tagsUntagged', untagged.length, { amount: money(sum(untagged)) }),
    );

    // A tag row opens the list filtered by it, in the same period.
    const family = used.find((entry) => entry.tag.name === 'Famiglia');
    expect(family).toBeDefined();
    await rowOf(tagsSection, 'Famiglia').click();
    await expect(page).toHaveURL(/\/transactions\?/);
    await expect(page).toHaveURL(new RegExp(`tag=${family?.tag.id}`));
    await expect(page.locator('[data-tx-list] [data-select-id]')).toHaveCount(
      ledger.transactions.filter(
        (tx) => inRange(tx.date, closed) && tx.tagIds.includes(family?.tag.id ?? ''),
      ).length,
    );
    await member.context.close();
  });

  test('a category card opens a dialog with the category and one of its transactions', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Categoria',
      email: 'stats-category@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const closed = previousMonth(monthOf(ledger.today));
    const parentOf = new Map(ledger.categories.map((c) => [c.id, c.parentId ?? c.id]));
    const nameOf = new Map(ledger.categories.map((c) => [c.id, c.name]));
    const spent = new Map<string, number>();
    for (const tx of counted(ledger, closed).filter((row) => row.kind === 'expense')) {
      const id = parentOf.get(tx.categoryId ?? '') ?? '';
      spent.set(id, (spent.get(id) ?? 0) + tx.amount);
    }
    const [topId] = [...spent.entries()].sort(([, a], [, b]) => b - a)[0] ?? [];
    const name = nameOf.get(topId ?? '') ?? '';
    const inside = counted(ledger, closed).find(
      (tx) => tx.kind === 'expense' && parentOf.get(tx.categoryId ?? '') === topId,
    );
    expect(inside).toBeDefined();

    await page.goto(`/stats?p=${closed.start}`);
    await cardOf(sectionOf(page, t('stats.split')), name).click();
    const dialog = page.getByRole('dialog', { name });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`c=${topId}`));
    await expect(dialog.getByText(inside?.description ?? '').first()).toBeVisible();

    await dialog.getByRole('link', { name: t('common.close') }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).not.toHaveURL(/[?&]c=/);
    await member.context.close();
  });

  test('‹ moves the figures and the title to the previous period', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Passi',
      email: 'stats-period@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const money = moneyFormatter(ledger, lang);
    const current = monthOf(ledger.today);
    const closed = previousMonth(current);
    // The page head names the period by its days (redesign §04): «1 – 30 settembre».
    const title = (range: { start: string; end: string }) =>
      formatPeriodRange(range, lang, ledger.today);
    const figure = (label: string) => statFigure(page, label);

    await page.goto('/stats');
    const now = summary(ledger, current);
    await expect(page.getByText(title(current), { exact: true })).toBeVisible();
    await expect(page.getByText(t('stats.soFar')).first()).toBeVisible();
    await expect(figure(t('stats.expenses'))).toContainText(money(now.spent));

    await page.getByRole('link', { name: t('web.shell.previousPeriod') }).click();
    const last = summary(ledger, closed);
    await expect(page.getByText(title(closed), { exact: true })).toBeVisible();
    await expect(page.getByText(t('period.closed')).first()).toBeVisible();
    await expect(figure(t('stats.income'))).toContainText(money(last.income));
    await expect(figure(t('stats.expenses'))).toContainText(money(last.spent));
    await expect(figure(t('stats.net'))).toContainText(money(last.income - last.spent, 'always'));
    await member.context.close();
  });

  test('a bar of the chart selects its period, and ← → move it (W6)', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Grafico',
      email: 'stats-chart@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const current = monthOf(ledger.today);
    const closed = previousMonth(current);
    // The page head names the period by its days (redesign §04): «1 – 30 settembre».
    const title = (range: { start: string; end: string }) =>
      formatPeriodRange(range, lang, ledger.today);

    await page.goto('/stats');
    await expect(page.getByText(title(current), { exact: true })).toBeVisible();
    const block = page.getByRole('region', { name: t('stats.expensesByPeriod') });
    // «Usual» is said in words under the chart; the term is in bold, so the text has no markup.
    await expect(block).toContainText(
      t('stats.usualNote', { amount: 'X' })
        .replace(/<\/?b>/g, '')
        .split('X')[0]
        ?.trim() ?? '',
    );

    // Six closed bars, then the running one, which is selected. Each bar is a link to its period.
    const bars = block.getByRole('link');
    await expect(bars.nth(6)).toHaveAttribute('aria-current', 'true');
    await bars.nth(5).click();
    await expect(page.getByText(title(closed), { exact: true })).toBeVisible();
    await expect(bars.nth(5)).toHaveAttribute('aria-current', 'true');
    await expect(block.locator('a[aria-current="true"]')).toHaveCount(1);

    // → goes back to the current month, ← to the previous one.
    await page.keyboard.press('ArrowRight');
    await expect(page.getByText(title(current), { exact: true })).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByText(title(closed), { exact: true })).toBeVisible();
    await member.context.close();
  });
});
