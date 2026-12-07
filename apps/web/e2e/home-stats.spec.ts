import type { Locator, Page, Route } from '@playwright/test';
import { type CurrencyCode, getCurrency } from '@saldo/core';
import {
  type AppLocale,
  formatDayMonth,
  formatMajor,
  formatMoneyParts,
  formatPeriodRange,
  formatWeekday,
  plural,
  type Translate,
  upperFirst,
} from '@saldo/i18n';
import { expect, test } from './fixtures';
import { addTransaction, money as moneyOf, startsWith } from './support/ledger';
import {
  counted,
  inRange,
  type Ledger,
  monthOf,
  nextMonth,
  previousMonth,
  readLedger,
  shiftDate,
  sum,
  summary,
} from './support/ledgerRows';
import { createMember } from './support/members';
import { appLocale, literal, moneyFormatter } from './support/txPage';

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
      .getByRole('radio', { name: startsWith(t('accounts.namePlaceholder.checking')) })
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
      await page.waitForLoadState('networkidle');
      const form = page.getByRole('form', { name: t('budgets.newBudget') });
      await form.getByRole('radio', { name: category, exact: true }).click();
      await form.getByRole('textbox', { name: t('budgets.limitLabel') }).fill(limit);
      await form.getByRole('button', { name: t('common.create') }).click();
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

/** A card of Statistiche, or a figure card, or an open expense list: each is a region named by its title. */
function regionOf(page: Page, name: string): Locator {
  return page.getByRole('region', { name, exact: true });
}

/**
 * Money in whole units, as the charts and «Per tag» write it (`short` of the page): «71 €». The figure cards and
 * the expense lists keep the minor units (`moneyFormatter`).
 */
function wholeFormatter(ledger: Pick<Ledger, 'currency'>, lang: AppLocale) {
  const currency = ledger.currency as CurrencyCode;
  const scale = 10 ** getCurrency(currency).minorDigits;
  return (minor: number): string => {
    const parts = formatMoneyParts(Math.round(minor / scale) * scale, currency, lang);
    if (parts.symbolPosition === 'suffix') return `${parts.sign}${parts.integer} ${parts.symbol}`;
    const gap = parts.symbol.length > 1 ? ' ' : '';
    return `${parts.sign}${parts.symbol}${gap}${parts.integer}`;
  };
}

/** «Martedì 1 dic»: the name of a day's bar (before its amount) and the title of its expense list. */
function dayName(date: string, lang: AppLocale): string {
  return upperFirst(`${formatWeekday(date, lang)} ${formatDayMonth(date, lang)}`, lang);
}

/** The counted expenses of a closed month, rolled up to the top-level category, the largest first. */
function topCategory(ledger: Ledger, range: { start: string; end: string }) {
  const parentOf = new Map(ledger.categories.map((c) => [c.id, c.parentId ?? c.id]));
  const nameOf = new Map(ledger.categories.map((c) => [c.id, c.name]));
  const spent = new Map<string, number>();
  for (const tx of counted(ledger, range).filter((row) => row.kind === 'expense')) {
    const id = parentOf.get(tx.categoryId ?? '') ?? '';
    spent.set(id, (spent.get(id) ?? 0) + tx.amount);
  }
  const [id = ''] = [...spent.entries()].sort(([, a], [, b]) => b - a)[0] ?? [];
  const rows = counted(ledger, range).filter(
    (tx) => tx.kind === 'expense' && parentOf.get(tx.categoryId ?? '') === id,
  );
  return { id, name: nameOf.get(id) ?? '', rows };
}

/** The amounts at the end of the row names of a list, in the order on screen. */
async function rowNames(list: Locator): Promise<string[]> {
  return list
    .getByRole('link')
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute('aria-label') ?? '').filter((name) => name !== ''),
    );
}

test.describe('Statistiche', () => {
  // September 2026: the seed tags its one-offs there («Famiglia» twice), and its salary («Lavoro»).
  const SEPTEMBER = monthOf('2026-09-01');

  test('a closed month: the figure cards, and «Per tag» adds up to its rows', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Statistiche',
      email: 'stats-closed@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const money = moneyFormatter(ledger, lang);
    const whole = wholeFormatter(ledger, lang);
    const rows = counted(ledger, SEPTEMBER);
    const { income, spent } = summary(ledger, SEPTEMBER);
    expect(income).toBeGreaterThan(0);

    await page.goto(`/stats?p=${SEPTEMBER.start}`);
    await expect(regionOf(page, t('stats.expenses'))).toContainText(money(spent));
    await expect(regionOf(page, t('stats.income'))).toContainText(money(income));
    await expect(regionOf(page, t('stats.left'))).toContainText(money(income - spent, 'always'));
    await expect(page.getByText(t('period.closed')).first()).toBeVisible();

    // «Per tag»: the expenses of each tag, then the expenses without one.
    const tags = regionOf(page, t('stats.byTag'));
    const used = ledger.tags
      .map((tag) => {
        const tagged = rows.filter((tx) => tx.kind === 'expense' && tx.tagIds.includes(tag.id));
        return { tag, count: tagged.length, amount: sum(tagged) };
      })
      .filter((entry) => entry.count > 0)
      .sort((a, b) => b.amount - a.amount);
    expect(used.length).toBeGreaterThanOrEqual(1);
    // The card reads its data in the browser: read the rows again until they arrive.
    await expect
      .poll(() => rowNames(tags))
      .toEqual(
        used.map(
          (entry) =>
            `#${entry.tag.name}, ${plural(t, lang, 'categories.uses', entry.count)}, ${whole(entry.amount)}`,
        ),
      );
    const untagged = rows.filter((tx) => tx.kind === 'expense' && tx.tagIds.length === 0);
    await expect(tags).toContainText(
      plural(t, lang, 'stats.tagsUntagged', untagged.length, { amount: whole(sum(untagged)) }),
    );

    // A tag row opens Transactions on that tag, in the same period.
    const family = used.find((entry) => entry.tag.name === 'Famiglia');
    expect(family).toBeDefined();
    await tags.getByRole('link', { name: literal(`#Famiglia, `) }).click();
    await expect(page).toHaveURL(/\/transactions\?/);
    await expect(page).toHaveURL(new RegExp(`tag=${family?.tag.id}`));
    await expect(page.locator('[data-tx-list] [data-select-id]')).toHaveCount(
      ledger.transactions.filter(
        (tx) => inRange(tx.date, SEPTEMBER) && tx.tagIds.includes(family?.tag.id ?? ''),
      ).length,
    );
    await member.context.close();
  });

  test('a category of «Dove sono andati» filters the page, in the URL, until it is removed', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Filtro',
      email: 'stats-filter@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const top = topCategory(ledger, SEPTEMBER);
    const remove = page.getByRole('button', {
      name: t('transactions.removeFilter', { name: top.name }),
    });
    const filtered = page.getByRole('heading', {
      level: 2,
      name: t('stats.categoryByPeriod', { name: top.name }),
      exact: true,
    });

    await page.goto(`/stats?p=${SEPTEMBER.start}`);
    const where = regionOf(page, t('stats.whereTitle'));
    const row = where.getByRole('button', { name: new RegExp(`^${literal(top.name).source}, `) });
    await row.click();
    await expect(page).toHaveURL(new RegExp(`cat=${top.id}`));
    await expect(row).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(t('stats.filteredOn'), { exact: true })).toBeVisible();
    await expect(remove).toBeVisible();
    await expect(filtered).toBeVisible();

    await page.reload();
    await expect(remove).toBeVisible();
    await expect(filtered).toBeVisible();

    await remove.click();
    await expect(page).not.toHaveURL(/cat=/);
    await expect(remove).toHaveCount(0);
    await expect(
      page.getByRole('heading', { level: 2, name: t('stats.periods'), exact: true }),
    ).toBeVisible();
    await member.context.close();
  });

  test('a day of «Giorno per giorno» opens its expenses, the largest first, and Esc closes them', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Giorno',
      email: 'stats-day@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const money = moneyFormatter(ledger, lang);
    const expenses = counted(ledger, SEPTEMBER).filter((tx) => tx.kind === 'expense');
    const byDay = new Map<string, number[]>();
    for (const tx of expenses) byDay.set(tx.date, [...(byDay.get(tx.date) ?? []), tx.amount]);
    // The busiest day, so «the largest first» has something to order.
    const [date = '', amounts = []] =
      [...byDay.entries()].sort(([, a], [, b]) => b.length - a.length)[0] ?? [];
    expect(amounts.length).toBeGreaterThan(1);

    await page.goto(`/stats?p=${SEPTEMBER.start}`);
    const day = regionOf(page, t('stats.daily')).getByRole('button', {
      name: new RegExp(`^${literal(dayName(date, lang)).source}, `),
    });
    await day.click();
    await expect(day).toHaveAttribute('aria-pressed', 'true');
    const list = regionOf(page, dayName(date, lang));
    await expect(list).toBeVisible();
    const names = await rowNames(list);
    const largestFirst = [...amounts].sort((a, b) => b - a);
    expect(names).toHaveLength(largestFirst.length);
    for (const [index, amount] of largestFirst.entries()) {
      expect(names[index]?.endsWith(`, ${money(amount)}`)).toBe(true);
    }

    // Esc closes the list and gives the focus back to the day.
    await page.keyboard.press('Escape');
    await expect(list).toHaveCount(0);
    await expect(day).toBeFocused();
    await expect(day).toHaveAttribute('aria-pressed', 'false');
    await member.context.close();
  });

  test('«Vedi le spese» lists the category, and «Apri in Transazioni» opens it there', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Spese',
      email: 'stats-category-list@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const money = moneyFormatter(ledger, appLocale(locale));
    const top = topCategory(ledger, SEPTEMBER);
    const largest = Math.max(...top.rows.map((tx) => tx.amount));

    await page.goto(`/stats?p=${SEPTEMBER.start}&cat=${top.id}`);
    const see = page.getByRole('button', { name: t('stats.seeExpenses') });
    await expect(see).toHaveAttribute('aria-expanded', 'false');
    await see.click();
    await expect(see).toHaveAttribute('aria-expanded', 'true');
    const list = regionOf(page, top.name);
    await expect(list).toContainText(money(sum(top.rows)));
    const names = await rowNames(list);
    expect(names).toHaveLength(top.rows.length);
    expect(names[0]?.endsWith(`, ${money(largest)}`)).toBe(true);

    await list.getByRole('link', { name: t('stats.openInTransactions') }).click();
    await expect(page).toHaveURL(/\/transactions\?/);
    await expect(page).toHaveURL(new RegExp(`category=${top.id}`));
    await expect(page).toHaveURL(new RegExp(`p=${SEPTEMBER.start}`));
    await member.context.close();
  });

  test('a column of «Periodi» moves the page to its period, and ← → move it too', async ({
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
    const column = (range: { start: string; end: string }) =>
      regionOf(page, t('stats.periods')).getByRole('button', {
        name: new RegExp(`^${literal(formatPeriodRange(range, lang, ledger.today)).source}, `),
      });

    await page.goto('/stats');
    // The page hydrates after its first paint: wait for a card before a key.
    await expect(regionOf(page, t('stats.spentSoFar'))).toBeVisible();
    await expect(column(current)).toHaveAttribute('aria-current', 'true');

    await column(closed).click();
    await expect(page).toHaveURL(new RegExp(`p=${closed.start}`));
    await expect(regionOf(page, t('stats.expenses'))).toBeVisible();
    await expect(column(closed)).toHaveAttribute('aria-current', 'true');
    await expect(
      regionOf(page, t('stats.periods')).locator('button[aria-current="true"]'),
    ).toHaveCount(1);

    await page.keyboard.press('ArrowRight');
    await expect(page).not.toHaveURL(/p=/);
    await expect(regionOf(page, t('stats.spentSoFar'))).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(new RegExp(`p=${closed.start}`));
    await expect(regionOf(page, t('stats.expenses'))).toBeVisible();
    await member.context.close();
  });

  test('the next period is a forecast, with the expected recurrences', async ({
    browser,
    t,
    locale,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Previsione',
      email: 'stats-forecast@e2e.test',
      seed: true,
    });
    const { page } = member;
    const ledger = await readLedger(member);
    const lang = appLocale(locale);
    const money = moneyFormatter(ledger, lang);
    const next = nextMonth(monthOf(ledger.today));
    // The seed's recurrences are monthly and start from their next occurrence: each falls once in the next month.
    const monthly = ledger.recurrences.filter(
      (recurrence) =>
        recurrence.frequency === 'monthly' &&
        recurrence.interval === 1 &&
        recurrence.startDate <= next.end &&
        (recurrence.endDate === null || recurrence.endDate >= next.start),
    );
    expect(monthly.length).toBeGreaterThan(0);

    await page.goto('/stats');
    await expect(regionOf(page, t('stats.spentSoFar'))).toBeVisible();
    await page.getByRole('link', { name: t('web.shell.nextPeriod') }).click();
    await expect(page).toHaveURL(new RegExp(`p=${next.start}`));
    await expect(page.getByText(t('period.forecast')).first()).toBeVisible();
    for (const label of ['stats.expensesAbout', 'stats.incomeAbout', 'stats.leftAbout'] as const) {
      await expect(regionOf(page, t(label))).toBeVisible();
    }
    const recurrences = regionOf(page, t('stats.forecastRecurrences'));
    await expect(recurrences.getByRole('listitem')).toHaveCount(monthly.length);
    for (const { template } of monthly) {
      const row = recurrences
        .getByRole('listitem')
        .filter({ has: page.getByText(template.description, { exact: true }) });
      const signed = template.kind === 'income' ? template.amount : -template.amount;
      await expect(row).toContainText(plural(t, lang, 'stats.forecastTimes', 1));
      await expect(row).toContainText(money(signed, 'always'));
    }
    await expect(recurrences).toContainText(t('stats.forecastHowTitle'));
    // The cards of a running period are not there: a forecast has no days nor categories yet.
    await expect(regionOf(page, t('stats.daily'))).toHaveCount(0);
    await member.context.close();
  });
});
