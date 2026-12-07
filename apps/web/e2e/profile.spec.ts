import type { Locator, Page } from '@playwright/test';
import { CYCLE_START_DAY_MAX, getCurrency } from '@saldo/core';
import { catalogs, formatMoney, LANGUAGE_NAMES, makeTranslator, timeZoneCity } from '@saldo/i18n';
import { expect, test } from './fixtures';
import { createMember } from './support/members';

const PREFERENCES = '/profile/preferences';

/** A card of a Profile page, by its title. */
function card(page: Page, title: string) {
  return page
    .getByRole('main')
    .locator('section')
    .filter({ has: page.getByRole('heading', { level: 2, name: title, exact: true }) });
}

/** The answer to the save of one setting: a batched tRPC call names every procedure in its URL. */
function savedSetting(page: Page, key: string) {
  return page.waitForResponse(
    (response) =>
      response.url().includes('profile.preferences.save') &&
      (response.request().postData() ?? '').includes(`"${key}"`) &&
      response.ok(),
  );
}

/**
 * Types in a search field until the page shows `effect`. A fill before hydration is lost when React takes the
 * field over, so the fill repeats until the page reacts to it.
 */
async function search(field: Locator, text: string, effect: Locator) {
  await expect(async () => {
    await field.fill(text);
    await expect(effect).toBeVisible({ timeout: 1000 });
  }).toPass();
}

/** Opens one preference's editor in place of the page, the way its «Modifica» does. */
async function openEditor(page: Page, key: 'currency' | 'timeZone') {
  await page.goto(`${PREFERENCES}?edit=${key}`);
}

test('/profile opens on Preferenze, with its three cards, and Preferenze is current in the menu', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Prefs Righe',
    email: 'prefs-rows@e2e.test',
  });
  const { page } = member;
  // D16: `/profile` is Preferenze, and its menu item is the current one.
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/profile$/);
  // G1: the frame's title is «Profilo»; the page is named by its menu item and its cards.
  await expect(page.getByRole('heading', { level: 1, name: t('profile.title') })).toBeVisible();
  const menu = page.getByRole('navigation', { name: t('profile.title') });
  await expect(menu.getByRole('link', { name: t('settings.preferences') })).toHaveAttribute(
    'aria-current',
    'page',
  );
  for (const title of [
    'web.preferences.appearanceSection',
    'period.title',
    'profile.currencyZoneSection',
  ] as const) {
    await expect(card(page, t(title))).toBeVisible();
  }

  // The menu item opens the same page on its own path.
  await menu.getByRole('link', { name: t('settings.preferences') }).click();
  await expect(page).toHaveURL(new RegExp(`${PREFERENCES}$`));
  await expect(menu.getByRole('link', { name: t('settings.preferences') })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await member.context.close();
});

test('the theme is saved as chosen, sets the document and survives a reload', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Prefs Tema',
    email: 'prefs-theme@e2e.test',
  });
  const { page } = member;
  await page.goto(PREFERENCES);
  const list = page.getByRole('radiogroup', { name: t('profile.theme') });
  await expect(list.getByRole('radio', { name: t('profile.system') })).toBeChecked();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/);

  await list.getByRole('radio', { name: t('profile.dark') }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(list.getByRole('radio', { name: t('profile.dark') })).toBeChecked();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(list.getByRole('radio', { name: t('profile.dark') })).toBeChecked();

  // «Sistema» gives the choice back to the browser: the attribute goes.
  await list.getByRole('radio', { name: t('profile.system') }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/);
  await member.context.close();
});

test('the language re-renders the whole page in the chosen language and survives a reload', async ({
  browser,
  t,
}) => {
  const en = makeTranslator(catalogs.en);
  const member = await createMember(browser, t, {
    name: 'Prefs Lingua',
    email: 'prefs-lang@e2e.test',
  });
  const { page } = member;
  await page.goto(PREFERENCES);
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  const field = page.getByRole('combobox', { name: t('profile.language') });
  await expect(field).toContainText(t('profile.system'));

  await field.click();
  await page.getByRole('option', { name: LANGUAGE_NAMES.en }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(
    page.getByRole('heading', { level: 2, name: en('web.preferences.appearanceSection') }),
  ).toBeVisible();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  const english = page.getByRole('combobox', { name: en('profile.language') });
  await expect(english).toContainText(LANGUAGE_NAMES.en);

  // Back to the browser's own language.
  await english.click();
  await page.getByRole('option', { name: en('profile.system') }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await member.context.close();
});

test('the period kind and the cycle day save as chosen and survive a reload', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Prefs Periodo',
    email: 'prefs-period@e2e.test',
  });
  const { page } = member;
  await page.goto(PREFERENCES);

  const kinds = page.getByRole('radiogroup', { name: t('period.title'), exact: true });
  const kind = (key: 'month' | 'cycle') =>
    kinds.getByRole('radio', { name: new RegExp(`^${t(`period.kind_${key}`)}`) });
  const later = page.getByRole('button', { name: t('accounts.dayIncrease') });
  const day = page.getByRole('group', { name: t('period.cycleStartDay') }).locator('output');
  const preview = page
    .getByText(t('profile.periodPreview'))
    .locator('xpath=following-sibling::*[1]');

  // The default onboarding tracks by calendar month: no cycle, so no start day.
  await expect(kind('month')).toBeChecked();
  await expect(later).toHaveCount(0);

  await kind('cycle').click();
  await expect(kind('cycle')).toBeChecked();
  await expect(day).toBeVisible();
  const start = Number(await day.textContent());
  // The stepper wraps past the last day.
  const target = String(((start + 1) % CYCLE_START_DAY_MAX) + 1);
  const before = await preview.textContent();
  // Two steps, one save 500 ms after the last one (B7).
  const saved = savedSetting(page, 'cycleStartDay');
  await later.click();
  await later.click();
  await expect(day).toHaveText(target);
  await expect(preview).not.toHaveText(before ?? '');
  await saved;

  await page.reload();
  await expect(kind('cycle')).toBeChecked();
  await expect(day).toHaveText(target);

  // Back to the month: the start day goes.
  await kind('month').click();
  await expect(kind('month')).toBeChecked();
  await expect(later).toHaveCount(0);
  await member.context.close();
});

test('the currency opens in place and asks first: cancel keeps it, confirm saves it', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Prefs Valuta',
    email: 'prefs-currency@e2e.test',
  });
  const { page } = member;
  await page.goto(PREFERENCES);
  const zones = card(page, t('profile.currencyZoneSection'));
  await zones
    .getByRole('link', { name: t('common.edit') })
    .first()
    .click();
  await expect(page).toHaveURL(/edit=currency$/);
  await expect(page.getByRole('heading', { level: 2, name: t('profile.currency') })).toBeVisible();
  const list = page.getByRole('radiogroup', { name: t('profile.currency') });
  await expect(list.getByRole('radio', { name: /^EUR/ })).toBeChecked();

  // Same number of decimals: the plain body.
  await list.getByRole('radio', { name: /^USD/ }).click();
  const dialog = page.getByRole('alertdialog', { name: t('profile.currencyConfirmTitle') });
  await expect(dialog).toContainText(t('profile.currencyConfirmBody'));
  await dialog.getByRole('button', { name: t('common.cancel') }).click();
  await expect(dialog).toHaveCount(0);
  await expect(list.getByRole('radio', { name: /^EUR/ })).toBeChecked();

  // A currency without minor digits: the dialog says where the point moves, and still saves.
  expect(getCurrency('JPY').minorDigits).not.toBe(getCurrency('EUR').minorDigits);
  await list.getByRole('radio', { name: /^JPY/ }).click();
  await expect(dialog).toContainText(
    t('profile.currencyConfirmScale', {
      before: formatMoney(184260, 'EUR', 'it'),
      after: formatMoney(184260, 'JPY', 'it'),
    }),
  );
  await dialog.getByRole('button', { name: t('common.cancel') }).click();
  await expect(dialog).toHaveCount(0);

  await list.getByRole('radio', { name: /^USD/ }).click();
  await dialog.getByRole('button', { name: t('common.save') }).click();
  await expect(dialog).toHaveCount(0);
  await expect(list.getByRole('radio', { name: /^USD/ })).toBeChecked();

  await page.reload();
  await expect(list.getByRole('radio', { name: /^USD/ })).toBeChecked();

  // «‹ Preferenze» goes back to the page, which shows the new currency.
  await page
    .getByRole('link', { name: t('settings.preferences') })
    .last()
    .click();
  await expect(page).toHaveURL(new RegExp(`${PREFERENCES}$`));
  await expect(zones).toContainText('USD');
  await member.context.close();
});

test('the currency search narrows the list and says when nothing matches', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Prefs Cerca',
    email: 'prefs-search@e2e.test',
  });
  const { page } = member;
  await openEditor(page, 'currency');
  const list = page.getByRole('radiogroup', { name: t('profile.currency') });
  const field = page.getByLabel(t('currencyPicker.search'));

  await expect(list.getByRole('radio', { name: /^CHF/ })).toBeVisible();
  await search(field, 'zzzzzz', page.getByText(t('currencyPicker.noResults')));
  await expect(list.getByRole('radio')).toHaveCount(0);

  await field.fill('CHF');
  await expect(list.getByRole('radio')).toHaveCount(1);
  await expect(list.getByRole('radio', { name: /^CHF/ })).toBeVisible();
  await member.context.close();
});

test('the time zone is searched by city, saved as chosen and survives a reload', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Prefs Fuso',
    email: 'prefs-zone@e2e.test',
  });
  const { page } = member;
  await openEditor(page, 'timeZone');
  const list = page.getByRole('radiogroup', { name: t('profile.timeZone') });
  const tokyo = timeZoneCity('Asia/Tokyo', 'it');

  const field = page.getByLabel(t('timeZone.search'));
  await search(field, 'zzzzzz', page.getByText(t('timeZone.noResults')));

  await field.fill(tokyo);
  const saved = savedSetting(page, 'timeZone');
  await list.getByRole('radio', { name: new RegExp(`^${tokyo}`) }).click();
  await expect(list.getByRole('radio', { name: new RegExp(`^${tokyo}`) })).toBeChecked();
  await saved;

  await page.reload();
  await expect(field).toHaveValue('');
  // The empty result proves that React holds the field; then the city.
  await search(field, 'zzzzzz', page.getByText(t('timeZone.noResults')));
  await field.fill(tokyo);
  await expect(list.getByRole('radio', { name: new RegExp(`^${tokyo}`) })).toBeChecked();

  await page
    .getByRole('link', { name: t('settings.preferences') })
    .last()
    .click();
  await expect(card(page, t('profile.currencyZoneSection'))).toContainText('Asia/Tokyo');
  await member.context.close();
});

test('the time zone opens its list in place, with the hours of this browser', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Prefs Fuso Posto',
    email: 'prefs-zone-place@e2e.test',
  });
  const { page } = member;
  await page.goto(PREFERENCES);
  await card(page, t('profile.currencyZoneSection'))
    .getByRole('link', { name: t('common.edit') })
    .last()
    .click();
  await expect(page).toHaveURL(/edit=timeZone$/);
  // The focus goes to the editor's heading (B8).
  await expect(page.getByRole('heading', { level: 2, name: t('profile.timeZone') })).toBeFocused();
  const list = page.getByRole('radiogroup', { name: t('profile.timeZone') });
  const tokyo = list.getByRole('radio', {
    name: new RegExp(`^${timeZoneCity('Asia/Tokyo', 'it')}`),
  });
  await expect(tokyo).toBeVisible();
  // The hour in Tokyo as this browser reads it now: the list did not get it from a render. Read
  // again on each try, so a new minute during the check does not fail it.
  const tokyoHour = () =>
    page.evaluate(() =>
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Tokyo',
        hourCycle: 'h23',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date()),
    );
  await expect
    .poll(async () => (await tokyo.textContent())?.includes(await tokyoHour()))
    .toBe(true);

  await page
    .getByRole('link', { name: t('settings.preferences') })
    .last()
    .click();
  await expect(page).toHaveURL(new RegExp(`${PREFERENCES}$`));
  await expect(list).toHaveCount(0);
  // Back on the page, the focus goes to the card of the row that opened the editor.
  await expect(
    page.getByRole('heading', { level: 2, name: t('profile.currencyZoneSection') }),
  ).toBeFocused();
  await member.context.close();
});

test('the account shows the name and the email, and says the address stays unverified without mail', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Prefs Account',
    email: 'prefs-account@e2e.test',
  });
  const { page } = member;
  await page.goto('/profile/account');
  await expect(
    page.getByText(member.name, { exact: true }).locator('visible=true').first(),
  ).toBeVisible();
  await expect(
    page.getByText(member.email, { exact: true }).locator('visible=true').first(),
  ).toBeVisible();
  // The harness configures no SMTP: the address cannot be confirmed, and the page says so instead
  // of offering a button that would fail.
  await expect(page.getByText(t('web.account.unverified'))).toBeVisible();
  await expect(page.getByText(t('web.account.mailOff'))).toBeVisible();
  await expect(page.getByRole('button', { name: t('web.account.verify') })).toHaveCount(0);
  await member.context.close();
});

test('the name is renamed in place, and the menu and the top bar show the new one', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Prefs Nome',
    email: 'prefs-name@e2e.test',
  });
  const { page } = member;
  const renamed = 'Prefs Rinominato';
  await page.goto('/profile/account');
  await page.getByRole('link', { name: t('web.account.nameEdit') }).click();
  await expect(page).toHaveURL(/edit=name$/);
  await expect(
    page.getByRole('heading', { level: 2, name: t('web.account.nameTitle') }),
  ).toBeVisible();
  const field = page.getByRole('main').getByLabel(t('web.auth.nameLabel'), { exact: true });
  await expect(field).toHaveValue(member.name);
  await field.fill(renamed);
  await page
    .getByRole('main')
    .getByRole('button', { name: t('common.save') })
    .click();

  await expect(page).toHaveURL(/\/profile\/account$/);
  const nameRow = card(page, t('profile.title'));
  await expect(nameRow).toContainText(renamed);
  // The who card above the menu.
  await expect(page.getByText(renamed, { exact: true }).locator('visible=true')).not.toHaveCount(0);
  // The top bar's account menu.
  await page.getByRole('button', { name: t('web.shell.accountMenu') }).click();
  await expect(page.getByRole('menu')).toContainText(renamed);
  await member.context.close();
});

test('Dati: three files to save, and the CSV import opens /profile/import', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Prefs Dati',
    email: 'prefs-data@e2e.test',
  });
  const { page } = member;
  await page.goto('/profile/data');
  const exports = card(page, t('io.exportSection'));
  for (const [key, href] of [
    ['io.backupJson', '/api/export/backup'],
    ['io.csvAll', '/api/export/csv?range=all'],
    ['io.csvPeriod', '/api/export/csv?range=period'],
  ] as const) {
    const name = `${t('web.data.download')} ${t(key)}`;
    await expect(exports.getByRole('link', { name, exact: true })).toHaveAttribute('href', href);
  }
  await expect(
    card(page, t('io.importSection')).getByRole('link', { name: t('web.data.chooseFile') }),
  ).toHaveAttribute('href', '/profile/import');
  await member.context.close();
});

test('below 760 px Profile is a list of groups, and a page has a way back (B3)', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Elenco',
    email: 'profile-list@e2e.test',
  });
  const { page } = member;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/profile');
  const menu = page.getByRole('navigation', { name: t('profile.title') });
  // The groups and no page.
  for (const group of [
    'profile.groupAccount',
    'profile.groupOrganise',
    'profile.groupConnections',
  ] as const) {
    await expect(menu.getByRole('heading', { name: t(group), exact: true })).toBeVisible();
  }
  // G1: «‹ Home» and the title «Profilo» over the list; no «‹ Profilo».
  await expect(page.getByRole('heading', { level: 1, name: t('profile.title') })).toBeVisible();
  await expect(
    page.getByRole('main').getByRole('link', { name: t('tabs.home'), exact: true }),
  ).toBeVisible();
  const back = page.getByRole('link', { name: t('web.profile.backLabel') });
  await expect(back).toBeHidden();

  await menu.getByRole('link', { name: t('web.connectors.title') }).click();
  await expect(page).toHaveURL(/\/profile\/connectors$/);
  await expect(
    page.getByRole('heading', { level: 1, name: t('web.connectors.title') }),
  ).toBeVisible();
  await expect(menu).toBeHidden();
  await back.click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(menu).toBeVisible();
  await member.context.close();
});

test('at 834 px the menu and the page sit side by side', async ({ browser, t }) => {
  const member = await createMember(browser, t, {
    name: 'Affiancati',
    email: 'profile-side@e2e.test',
  });
  const { page } = member;
  await page.setViewportSize({ width: 834, height: 1112 });
  await page.goto(PREFERENCES);
  const menu = page.getByRole('navigation', { name: t('profile.title') });
  const heading = page.getByRole('heading', {
    level: 2,
    name: t('web.preferences.appearanceSection'),
  });
  await expect(menu).toBeVisible();
  await expect(heading).toBeVisible();
  const menuBox = await menu.boundingBox();
  const headingBox = await heading.boundingBox();
  expect(menuBox).not.toBeNull();
  expect(headingBox).not.toBeNull();
  if (menuBox !== null && headingBox !== null) {
    expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(headingBox.x);
  }
  await member.context.close();
});

test('the avatar opens the account menu, with Profile and Sign out (W10)', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Menu',
    email: 'profile-menu@e2e.test',
  });
  const { page } = member;
  await page.goto('/home');
  await page.getByRole('button', { name: t('web.shell.accountMenu') }).click();
  const popup = page.getByRole('menu');
  await expect(popup).toContainText('profile-menu@e2e.test');
  await expect(popup.getByRole('menuitem', { name: t('profile.title') })).toBeVisible();
  await popup.getByRole('menuitem', { name: t('sync.signOut') }).click();
  await expect(page).toHaveURL(/\/login/);
  await member.context.close();
});
