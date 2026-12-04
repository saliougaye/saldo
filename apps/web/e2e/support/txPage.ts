import { expect, type Locator, type Page } from '@playwright/test';
import type { CurrencyCode } from '@saldo/core';
import type { SignDisplay, Translate } from '@saldo/i18n';
import { type AppLocale, formatDayMonth, formatMoney, formatWeekday } from '@saldo/i18n';
import { type Ledger, shiftDate } from './ledgerRows';

/** The locale the project runs in (`it-IT` → `it`), as the app's own formatters take it. */
export function appLocale(locale: string | undefined): AppLocale {
  return (locale ?? 'it').slice(0, 2) as AppLocale;
}

/** Money as the pages write it: the app's own formatter, so a figure is compared as it is read. */
export function moneyFormatter(ledger: Pick<Ledger, 'currency'>, locale: AppLocale) {
  return (minor: number, sign: SignDisplay = 'negative'): string =>
    formatMoney(minor, ledger.currency as CurrencyCode, locale, sign);
}

/**
 * A key figure of Statistiche (the label, then the amount), not the chart legend that repeats the
 * words: each figure is a `<figure>` captioned by its label.
 */
export function statFigure(page: Page, label: string): Locator {
  return page.getByRole('figure', { name: label, exact: true });
}

/** «Oggi · 6 ott», «Ieri · 5 ott», then «Domenica · 4 ott»: the title of a day's section. */
export function dayHeading(date: string, today: string, t: Translate, locale: AppLocale): string {
  const weekday = formatWeekday(date, locale);
  const name =
    date === today
      ? t('txForm.today')
      : date === shiftDate(today, -1)
        ? t('txForm.yesterday')
        : weekday.charAt(0).toLocaleUpperCase(locale) + weekday.slice(1);
  return `${name} · ${formatDayMonth(date, locale)}`;
}

/** The innermost row of Statistiche (a link or a plain row) that holds `title`. */
export function rowOf(scope: Locator, title: string): Locator {
  return scope
    .locator('a, div')
    .filter({ has: scope.page().getByText(title, { exact: true }) })
    .last();
}

/** A row of the list of Transazioni (a button that opens its edit form), by the title it shows. */
export function txRow(page: Page, title: string): Locator {
  return page
    .locator('[data-tx-list] [data-select-id]')
    .filter({ has: page.locator('span', { hasText: new RegExp(`^${literal(title).source}`) }) });
}

/** The day of the list of Transazioni named «Oggi · 6 ott»: a region with the rows of that day. */
export function daySection(page: Page, name: string): Locator {
  return page.locator('[data-tx-list]').getByRole('region', { name, exact: true });
}

/** The section whose heading is `name`. */
export function sectionOf(page: Page, name: string): Locator {
  return page.locator('section').filter({
    has: page.getByRole('heading', { level: 2, name, exact: true }),
  });
}

interface NewExpense {
  amount: string;
  description: string;
  /** The category tile's name. */
  category: string;
}

/** Fills «Nuova transazione» as an expense and saves it. Returns the id of the new row. */
export async function createExpense(page: Page, t: Translate, input: NewExpense): Promise<string> {
  // The top bar's link: Transazioni also has its own «Nuova transazione» in the page.
  await page
    .getByRole('banner')
    .getByRole('link', { name: t('web.shell.newTransaction') })
    .click();
  const form = page.getByRole('dialog', { name: t('txForm.newTitle') });
  await form.getByLabel(t('txForm.amount')).fill(input.amount);
  await form.getByLabel(t('txForm.descriptionExpense')).fill(input.description);
  // The tiles only hold the categories used before; the full list is always there.
  await form.getByRole('button', { name: t('txForm.allCategories') }).click();
  await page.getByRole('option', { name: input.category, exact: true }).click();
  await form.getByRole('button', { name: t('txForm.create') }).click();
  // Save closes the dialog, and the list shows the new row: its button carries its id. The row's title is
  // the description, whole.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const row = txRow(page, input.description).first();
  await expect(row).toBeVisible();
  const id = await row.getAttribute('data-select-id');
  if (id === null) throw new Error('the saved transaction has no row');
  return id;
}

/** A regular expression that matches `text` literally. */
export function literal(text: string): RegExp {
  return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
}
