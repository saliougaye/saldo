import type { Locator, Page } from '@playwright/test';
import type { Translate } from '@saldo/i18n';
import { expect, test } from './fixtures';
import {
  addTransaction,
  escapeRegExp,
  fillTransaction,
  listRow,
  localToday,
  money,
  saveTransaction,
} from './support/ledger';
import { createMember } from './support/members';

const MAIN = 'Conto principale';

/** Conti answers once the island has hydrated (redesign v2, 3.4): a click before that is lost. */
async function openAccounts(page: Page, query = ''): Promise<void> {
  await page.goto(`/accounts${query}`);
  await page.waitForLoadState('networkidle');
}

/** A row of the list card: an account, a goal, or an archived one. Each one is a button that selects it. */
function row(scope: Page | Locator, page: Page, name: string): Locator {
  return scope.getByRole('button').filter({ has: page.getByText(name, { exact: true }) });
}

/** The right card of an account or a goal: a region named by its heading. */
function card(page: Page, name: string): Locator {
  return page.getByRole('region', { name, exact: true });
}

/** A redesign v2 form in the right card (redesign 3.5): a form named by its title. */
function form(page: Page, name: string): Locator {
  return page.getByRole('form', { name, exact: true });
}

/** A day stepper of the card form: `+` from the day it shows to `to`, wrapping after 28. */
async function stepDay(scope: Locator, t: Translate, label: string, from: number, to: number) {
  const increase = scope
    .getByRole('group', { name: label, exact: true })
    .getByRole('button', { name: t('accounts.dayIncrease') });
  for (let step = 0; step < (to - from + 28) % 28; step += 1) await increase.click();
}

/** «Archivio» at the end of the list: its button carries the count. */
function archiveToggle(page: Page, t: Translate): Locator {
  return page.getByRole('button', {
    name: new RegExp(`^${escapeRegExp(t('accounts.archiveTitle'))}`),
  });
}

/** The first part of a sentence, before its value: «2 obiettivi · » of «2 obiettivi · 3.000,00 € liberi». */
function before(sentence: string): string {
  return sentence.split('§')[0] ?? sentence;
}

/** «Patrimonio complessivo» and «Totale spendibile», as the list card prints them. */
async function worthFigures(
  page: Page,
  t: Translate,
): Promise<{ netWorth: string; spendable: string }> {
  const text = await page
    .getByRole('region', { name: t('accounts.netWorth'), exact: true })
    .innerText();
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
  return {
    netWorth: lines[lines.indexOf(t('accounts.netWorth')) + 1] ?? '',
    spendable: lines[lines.indexOf(t('accounts.spendable')) + 1] ?? '',
  };
}

test('the first account opens beside the list, and a click opens another one with its line', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Chiara',
    email: 'chiara-accounts@e2e.test',
    seed: true,
  });
  const { page } = member;
  await page.setViewportSize({ width: 1280, height: 900 });
  await openAccounts(page);
  await expect(page.getByRole('heading', { name: t('accounts.title'), level: 1 })).toBeVisible();

  // Groups: «Da spendere» holds the spendable accounts, «Risparmi e investimenti» the savings.
  const spending = page.getByRole('region', { name: t('accounts.spending'), exact: true });
  const savings = page.getByRole('region', { name: t('accounts.savings'), exact: true });
  await expect(row(spending, page, MAIN)).toBeVisible();
  await expect(row(spending, page, 'Contanti')).toBeVisible();
  await expect(row(spending, page, 'Risparmi')).toHaveCount(0);
  await expect(row(savings, page, 'Risparmi')).toBeVisible();

  // Without a selection the right card shows the first account, and its row is pressed.
  await expect(card(page, MAIN)).toBeVisible();
  await expect(row(spending, page, MAIN)).toHaveAttribute('aria-pressed', 'true');

  await row(spending, page, 'Contanti').click();
  await expect(page).toHaveURL(/\/accounts\?a=[^&]+$/);
  const contanti = card(page, 'Contanti');
  await expect(contanti).toBeVisible();
  await expect(row(spending, page, 'Contanti')).toHaveAttribute('aria-pressed', 'true');
  await expect(contanti.getByText(t('home.income'), { exact: true })).toBeVisible();
  await expect(contanti.getByText(t('home.expenses'), { exact: true })).toBeVisible();
  await expect(
    contanti.getByRole('img', { name: t('accounts.trendLabel_other', { count: 8 }) }),
  ).toBeVisible();

  await member.context.close();
});

test('an account with goals says what is free, and cannot be archived; «Modifica conto» opens its form', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Ilaria',
    email: 'ilaria-accounts@e2e.test',
    seed: true,
  });
  const { page } = member;
  await openAccounts(page);

  // W9: the two goals are pockets of «Risparmi», in «Obiettivi»; «Risparmi» says what is free.
  const goals = page.getByRole('region', { name: t('goals.title'), exact: true });
  await expect(row(goals, page, 'Viaggio in Giappone')).toBeVisible();
  await expect(row(goals, page, 'Fondo emergenza')).toBeVisible();
  const savings = page.getByRole('region', { name: t('accounts.savings'), exact: true });
  await expect(row(savings, page, 'Risparmi')).toContainText(
    before(t('accounts.goalsFree_other', { count: 2, amount: '§' })),
  );

  await row(savings, page, 'Risparmi').click();
  const risparmi = card(page, 'Risparmi');
  // The split of what it holds: the goals and what is free.
  await expect(risparmi).toContainText(
    before(t('accounts.inGoals_other', { count: 2, amount: '§' })),
  );
  await expect(risparmi).toContainText(before(t('accounts.freeAmount', { amount: '§' })));
  await expect(risparmi.getByText(t('accounts.closeGoalsFirst_other', { count: 2 }))).toBeVisible();
  await expect(risparmi.getByRole('button', { name: t('accounts.archive') })).toHaveCount(0);

  // «Modifica conto» changes the right card into the form (`?a=ID&edit`); «Annulla» goes back to the detail.
  await risparmi.getByRole('button', { name: t('accounts.editAccount') }).click();
  await expect(page).toHaveURL(/\/accounts\?a=[^&]+&edit$/);
  const edit = form(page, t('accounts.editAccount'));
  await expect(edit.getByRole('heading', { name: t('accounts.editAccount') })).toBeFocused();
  await expect(edit.getByLabel(t('accounts.name'), { exact: true })).toHaveValue('Risparmi');
  await edit.getByRole('button', { name: t('common.cancel'), exact: true }).click();
  await expect(risparmi).toBeVisible();
  await expect(page).toHaveURL(/\/accounts\?a=[^&]+$/);

  await member.context.close();
});

test('an account is archived after a question, and «Annulla» brings it back', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Gaia',
    email: 'gaia-accounts@e2e.test',
    seed: true,
  });
  const { page } = member;
  await openAccounts(page);
  const spending = page.getByRole('region', { name: t('accounts.spending'), exact: true });

  await row(spending, page, 'Contanti').click();
  const contanti = card(page, 'Contanti');
  await contanti.getByRole('button', { name: t('accounts.archive') }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText(t('accounts.archiveConfirmTitle', { name: 'Contanti' }));
  await dialog.getByRole('button', { name: t('common.cancel') }).click();
  await expect(dialog).toBeHidden();
  await expect(row(spending, page, 'Contanti')).toBeVisible();

  await contanti.getByRole('button', { name: t('accounts.archive') }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: t('common.archive'), exact: true })
    .click();
  await expect(page).toHaveURL(/\/accounts$/);
  await expect(row(spending, page, 'Contanti')).toHaveCount(0);
  await expect(page.getByText(t('accounts.archivedToast', { name: 'Contanti' }))).toBeVisible();
  // The archive button is gone: the focus moves to the heading of the detail that takes its place.
  await expect(card(page, MAIN).getByRole('heading', { name: MAIN, level: 2 })).toBeFocused();

  await page.getByRole('button', { name: t('common.undo') }).click();
  await expect(row(spending, page, 'Contanti')).toBeVisible();
  await expect(card(page, 'Contanti')).toBeVisible();
  await expect(
    card(page, 'Contanti').getByRole('heading', { name: 'Contanti', level: 2 }),
  ).toBeFocused();
  await expect(page).toHaveURL(/\/accounts\?a=[^&]+$/);

  await member.context.close();
});

test('an archived account waits in «Archivio», leaves the net worth, and is restored', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Bruno',
    email: 'bruno-accounts@e2e.test',
    seed: true,
  });
  const { page } = member;
  await openAccounts(page);
  const spending = page.getByRole('region', { name: t('accounts.spending'), exact: true });
  const start = await worthFigures(page, t);
  await expect(archiveToggle(page, t)).toHaveCount(0);

  await row(spending, page, 'Contanti').click();
  await card(page, 'Contanti')
    .getByRole('button', { name: t('accounts.archive') })
    .click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: t('common.archive'), exact: true })
    .click();
  await expect(row(spending, page, 'Contanti')).toHaveCount(0);

  // An archived account leaves the net worth and the spendable total (3.6i, U1).
  await expect.poll(async () => (await worthFigures(page, t)).spendable).not.toBe(start.spendable);
  await expect.poll(async () => (await worthFigures(page, t)).netWorth).not.toBe(start.netWorth);

  // «Archivio» opens in place, and the URL keeps it open.
  const toggle = archiveToggle(page, t);
  await expect(toggle).toContainText('1');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page).toHaveURL(/[?&]archive(&|$)/);

  // Its read-only detail: no edit, a line on the net worth, «Ripristina conto».
  await row(page.getByRole('main'), page, 'Contanti').click();
  const archived = card(page, 'Contanti');
  await expect(archived.getByText(t('accounts.archivedBadge'), { exact: true })).toBeVisible();
  await expect(archived).toContainText(
    new RegExp(
      `${escapeRegExp(t('accounts.outOfNetWorth'))}|${escapeRegExp(t('accounts.zeroBalance'))}`,
    ),
  );
  await expect(archived.getByRole('button', { name: t('accounts.editAccount') })).toHaveCount(0);

  await archived.getByRole('button', { name: t('accounts.restoreAccount') }).click();
  await expect(row(spending, page, 'Contanti')).toBeVisible();
  await expect(
    card(page, 'Contanti').getByRole('button', { name: t('accounts.editAccount') }),
  ).toBeVisible();
  await expect(archiveToggle(page, t)).toHaveCount(0);
  await expect.poll(async () => (await worthFigures(page, t)).spendable).toBe(start.spendable);
  await expect.poll(async () => (await worthFigures(page, t)).netWorth).toBe(start.netWorth);

  await member.context.close();
});

test('a credit card shows what it owes, its next charge, «Salda carta», and the statement once it is paid', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Davide',
    email: 'davide-card@e2e.test',
  });
  const { page } = member;

  // A close day that is not today, so the expense below belongs to the open statement.
  const todayOfMonth = Number(localToday().slice(8, 10));
  const closeDay = todayOfMonth === 10 ? 11 : 10;

  await openAccounts(page);
  await page.getByRole('button', { name: t('accounts.newAccount'), exact: true }).click();
  await expect(page).toHaveURL(/\/accounts\?new$/);
  // «Nuovo conto» starts with the type tiles; a tile opens the form of that type.
  await page
    .getByRole('radio', { name: new RegExp(escapeRegExp(t('accountTypes.credit_card'))) })
    .click();
  await expect(page).toHaveURL(/\/accounts\?new&type=credit_card$/);
  const newCard = form(page, t('accounts.newAccount'));
  await expect(newCard.getByRole('heading', { name: t('accounts.newAccount') })).toBeFocused();

  // The name is required: «Crea» waits for it.
  const create = newCard.getByRole('button', { name: t('common.create') });
  await expect(create).toBeDisabled();
  await newCard.getByLabel(t('accounts.name'), { exact: true }).fill('Visa');
  // A card takes what it owes today as a positive amount; it is stored below zero.
  await newCard.getByRole('textbox', { name: t('accounts.toRepayToday') }).fill('200');
  await stepDay(newCard, t, t('accounts.closesOn'), 28, closeDay);
  await stepDay(newCard, t, t('accounts.chargedOnLabel'), 15, 20);
  await expect(newCard.getByRole('button', { name: MAIN })).toHaveAttribute('aria-pressed', 'true');
  await create.click();
  await expect(page.getByText(t('accounts.created', { name: 'Visa' }))).toBeVisible();

  // The saved card opens in the right card: it owes the 200 it started with.
  await expect(page).toHaveURL(/\/accounts\?a=/);
  const detail = card(page, 'Visa');
  await expect(detail.getByText(t('accounts.toRepay'))).toBeVisible();
  await expect(detail).toContainText(money(20000));
  await expect(detail.getByText(t('accounts.accruedInCycle'))).toBeVisible();
  await expect(detail.getByText(t('accounts.nextCharge'))).toBeVisible();
  // The statement closed with the 200 owed, and the bank takes it on the charge day.
  await expect(detail.getByText(t('accounts.statementShort'))).toBeVisible();

  // «Salda carta» opens a transfer into the card, for the statement, on its charge day (or today).
  await detail.getByRole('link', { name: t('accounts.settleCard') }).click();
  await expect(page).toHaveURL(/\/transactions\?new/);
  const settle = page.getByRole('dialog');
  await expect(settle.getByRole('radio', { name: t('kinds.transfer') })).toBeChecked();
  await expect(settle.getByRole('textbox', { name: t('txForm.amount') })).toHaveValue(/^200/);
  await expect(settle.getByRole('combobox', { name: t('txForm.to'), exact: true })).toContainText(
    'Visa',
  );
  await expect(settle.getByRole('combobox', { name: t('txForm.from'), exact: true })).toContainText(
    MAIN,
  );
  // The date field is the calendar's trigger: it carries the chosen day.
  const date = await settle.getByLabel(t('txForm.date'), { exact: true }).getAttribute('data-date');
  expect((date ?? '') >= localToday()).toBe(true);

  // A 50 expense on the card is accrued in the open cycle and adds to what the card owes.
  await addTransaction(page, t, {
    amount: '50',
    description: 'Cena',
    category: 'Ristoranti',
    account: 'Visa',
  });
  await openAccounts(page);
  // W9: a card in debt says «da rimborsare» in its row, under what it owes.
  const visaRow = row(page.getByRole('main'), page, 'Visa');
  await expect(visaRow).toContainText(t('accounts.toRepay'), { ignoreCase: true });
  await expect(visaRow).toContainText(money(25000));
  await visaRow.click();
  const owing = card(page, 'Visa');
  await expect(owing).toContainText(money(25000));
  await expect(owing.getByText(t('accounts.accruedInCycle'))).toBeVisible();
  await expect(owing).toContainText(money(5000));

  // Paying the statement (200) from the main account settles it: «Saldato» replaces the figure.
  await addTransaction(page, t, {
    kind: 'transfer',
    amount: '200',
    account: MAIN,
    to: 'Visa',
  });
  await openAccounts(page);
  await row(page.getByRole('main'), page, 'Visa').click();
  const settled = card(page, 'Visa');
  await expect(settled.getByText(t('accounts.paidShort'))).toBeVisible();
  await expect(settled).toContainText(money(5000));

  await member.context.close();
});

test('a goal goes from creation through a top up to its close, and a closed goal is restored', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Elena',
    email: 'elena-goal@e2e.test',
  });
  const { page } = member;
  const goal = 'Vacanza';

  await page.goto('/profile/goals');
  await expect(page.getByText(t('goals.emptyBody'))).toBeVisible();
  // «Crea un obiettivo» of Profilo's empty card opens the form in Conti's right card (D15).
  await page.getByRole('link', { name: t('goals.create') }).click();
  await expect(page).toHaveURL(/\/accounts\?newGoal$/);
  await page.waitForLoadState('networkidle');
  const newGoal = form(page, t('goals.newGoal'));

  // The gaps are named in the order of the form: name, then target. The deadline and the account have defaults.
  const create = newGoal.getByRole('button', { name: t('common.create') });
  await expect(create).toBeDisabled();
  await newGoal.getByLabel(t('goals.name'), { exact: true }).fill(goal);
  await expect(newGoal.getByText(t('goals.missing_target'))).toBeVisible();
  await newGoal.getByRole('textbox', { name: t('goals.targetLabel') }).fill('500');
  await expect(
    newGoal.getByRole('radio', { name: new RegExp(`^${escapeRegExp(MAIN)}`) }),
  ).toHaveAttribute('aria-checked', 'true');
  await create.click();

  // The goal is saved: its card opens, with nothing in it yet.
  await expect(page.getByText(t('goals.createdToast', { name: goal }))).toBeVisible();
  await expect(page).toHaveURL(/\/accounts\?g=/);
  const goals = page.getByRole('region', { name: t('goals.title'), exact: true });
  const panel = card(page, goal);
  await expect(panel.getByText(t('goals.noMovements'))).toBeVisible();

  // «Accantona» opens a transfer from the account to the goal; the amount is left to the person.
  await panel.getByRole('link', { name: t('goals.setAside') }).click();
  await fillTransaction(page, t, { kind: 'transfer', amount: '200' });
  await saveTransaction(page, t);
  // «Preleva» goes the other way.
  await openAccounts(page);
  await row(goals, page, goal).click();
  await card(page, goal)
    .getByRole('link', { name: t('goals.withdraw') })
    .click();
  await fillTransaction(page, t, { kind: 'transfer', amount: '50' });
  await saveTransaction(page, t);

  // 200 − 50 is set aside: the goal's card says so, the account keeps its 1.000 and 850 are free.
  await openAccounts(page);
  await expect(row(page.getByRole('main'), page, MAIN)).toContainText(money(100000));
  await expect(page.getByRole('main')).toContainText(
    new RegExp(`${escapeRegExp(money(85000))}\\s*${escapeRegExp(t('goals.free'))}`),
  );
  await row(goals, page, goal).click();
  const funded = card(page, goal);
  await expect(funded).toContainText(money(15000));
  await expect(funded.getByText(t('goals.noMovements'))).toHaveCount(0);

  // Closing a funded goal asks what happened to the money; «Tornano liberi» closes it and gives it back.
  await funded.getByRole('button', { name: t('goals.close') }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText(t('goals.closeConfirmTitle', { name: goal }));
  await expect(dialog).toContainText(t('goals.closeQuestion', { amount: money(15000) }));
  const confirmClose = dialog.getByRole('button', { name: t('goals.close') });
  await expect(confirmClose).toBeDisabled();
  await dialog
    .getByRole('radio', { name: new RegExp(escapeRegExp(t('goals.closeFree', { name: MAIN }))) })
    .check();
  await confirmClose.click();
  await expect(page).toHaveURL(/\/accounts$/);
  await expect(row(goals, page, goal)).toHaveCount(0);
  await expect(row(page.getByRole('main'), page, MAIN)).toContainText(money(100000));
  await expect(page.getByText(t('goals.free'), { exact: true })).toHaveCount(0);

  // The closed goal waits in «Archivio», with the day it was closed.
  const toggle = archiveToggle(page, t);
  await toggle.click();
  const closedRow = row(page.getByRole('main'), page, goal);
  await expect(closedRow).toContainText(before(t('goals.closedOn', { date: '§' })));
  await closedRow.click();
  const closed = card(page, goal);
  await expect(closed.getByText(t('goals.closedBadge'), { exact: true })).toBeVisible();

  // «Ripristina obiettivo» opens it again; «Annulla» puts it back in «Archivio».
  await closed.getByRole('button', { name: t('goals.restore') }).click();
  await expect(row(goals, page, goal)).toBeVisible();
  await expect(page.getByText(t('accounts.restored', { name: goal }))).toBeVisible();
  await page.getByRole('button', { name: t('common.undo') }).click();
  await expect(row(goals, page, goal)).toHaveCount(0);
  await expect(card(page, goal).getByText(t('goals.closedBadge'), { exact: true })).toBeVisible();

  // Profilo → Obiettivi lists it apart, and «Ripristina» opens it again there too.
  await page.goto('/profile/goals');
  const closedList = page.locator('section').filter({
    has: page.getByRole('heading', { name: t('web.accounts.closedGoals') }),
  });
  await expect(closedList.getByText(goal)).toBeVisible();
  await closedList.getByRole('button', { name: t('accounts.restore') }).click();
  await expect(closedList).toBeHidden();
  await expect(listRow(page, goal)).toBeVisible();

  await member.context.close();
});

test('closing a funded goal with «Registra la spesa» records the expense and closes the goal', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Fabio',
    email: 'fabio-goal@e2e.test',
  });
  const { page } = member;
  const goal = 'Bici';

  // An old link of Profilo opens the form in Conti.
  await page.goto('/profile/goals?new');
  await expect(page).toHaveURL(/\/accounts\?newGoal$/);
  await page.waitForLoadState('networkidle');
  const newGoal = form(page, t('goals.newGoal'));
  await newGoal.getByLabel(t('goals.name'), { exact: true }).fill(goal);
  await newGoal.getByRole('textbox', { name: t('goals.targetLabel') }).fill('300');
  // «Già messi da parte» moves that much from the account into the goal at creation.
  await newGoal.getByRole('textbox', { name: t('goals.alreadySaved') }).fill('120');
  await newGoal.getByRole('button', { name: t('common.create') }).click();
  await expect(page).toHaveURL(/\/accounts\?g=/);

  const goals = page.getByRole('region', { name: t('goals.title'), exact: true });
  const panel = card(page, goal);
  await expect(panel).toContainText(money(12000));
  await panel.getByRole('button', { name: t('goals.close') }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog
    .getByRole('radio', { name: new RegExp(escapeRegExp(t('goals.closeSpentHint'))) })
    .check();
  await dialog.getByRole('button', { name: t('goals.close') }).click();

  // «Li ho spesi» opens the expense in the right card, from the goal, for everything it holds. Saving it closes
  // the goal; the toast offers «Annulla».
  await expect(page).toHaveURL(/\/accounts\?g=[^&]+&spend$/);
  const spend = card(page, t('goals.close'));
  await expect(spend.getByRole('textbox', { name: t('txForm.amount') })).toHaveValue(/^120/);
  await fillTransaction(page, t, { amount: '120', category: 'Shopping' }, spend);
  await saveTransaction(page, t, /\/accounts$/, spend);
  await expect(page.getByText(t('goals.closedSpentToast', { amount: money(12000) }))).toBeVisible();

  await openAccounts(page);
  await expect(row(goals, page, goal)).toHaveCount(0);
  // The 120 left the account for good: 1.000 − 120.
  await expect(row(page.getByRole('main'), page, MAIN)).toContainText(money(88000));
  await page.goto('/profile/goals');
  await expect(
    page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: t('web.accounts.closedGoals') }) })
      .getByText(goal),
  ).toBeVisible();

  await member.context.close();
});

test('at 834 px the list and the detail are one page each, with «‹ Conti» between them', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Leo',
    email: 'leo-accounts@e2e.test',
    seed: true,
  });
  const { page } = member;
  await page.setViewportSize({ width: 834, height: 1000 });
  await openAccounts(page);
  const spending = page.getByRole('region', { name: t('accounts.spending'), exact: true });

  // The list only: no detail mounts, and no row is pressed until one is chosen.
  await expect(row(spending, page, 'Contanti')).toBeVisible();
  await expect(card(page, MAIN)).toHaveCount(0);
  await expect(page.getByRole('main').locator('[aria-pressed="true"]')).toHaveCount(0);

  await row(spending, page, 'Contanti').click();
  const contanti = card(page, 'Contanti');
  await expect(contanti).toBeVisible();
  await expect(contanti.getByRole('heading', { name: 'Contanti', level: 2 })).toBeFocused();
  await expect(spending).toBeHidden();
  // WCAG 2.5.3: the name of «‹ Conti» starts with the text it shows.
  const back = page.getByRole('button', {
    name: new RegExp(`^${escapeRegExp(t('accounts.title'))}\\b`),
  });
  await expect(back).toBeVisible();
  await expect(back).toContainText(t('accounts.title'));

  await back.click();
  await expect(page).toHaveURL(/\/accounts$/);
  await expect(spending).toBeVisible();
  await expect(card(page, 'Contanti')).toHaveCount(0);
  // The focus goes back to the row the detail came from.
  await expect(row(spending, page, 'Contanti')).toBeFocused();

  await member.context.close();
});

test('the type of an account is locked on edit', async ({ browser, t }) => {
  const member = await createMember(browser, t, {
    name: 'Marta',
    email: 'marta-accounts@e2e.test',
  });
  const { page } = member;
  await openAccounts(page);
  await card(page, MAIN)
    .getByRole('button', { name: t('accounts.editAccount') })
    .click();
  const edit = form(page, t('accounts.editAccount'));
  await expect(edit.getByText(t('accounts.typeLockedHint'))).toBeVisible();
  await expect(edit.getByRole('button', { name: t('recurrence.change') })).toHaveCount(0);

  await member.context.close();
});

test('a preset chip fills the new goal in place: no new fetch, the focus stays (review 3.5)', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Olga',
    email: 'olga-preset@e2e.test',
  });
  const { page } = member;
  await openAccounts(page, '?newGoal');
  const newGoal = form(page, t('goals.newGoal'));
  const trip = newGoal.getByRole('button', { name: t('goals.presetTrip') });
  await expect(trip).toHaveAttribute('aria-pressed', 'false');

  // Bug: the preset was part of the query key, so a chip made a new key, the card suspended and the focus fell.
  const formFetches: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('accounts.goalForm')) formFetches.push(request.url());
  });
  await trip.click();
  await expect(page).toHaveURL(/[?&]preset=trip/);
  await expect(trip).toHaveAttribute('aria-pressed', 'true');
  await expect(trip).toBeFocused();
  await expect(newGoal.getByLabel(t('goals.name'), { exact: true })).toHaveValue(
    t('goals.presetTripName'),
  );
  await page.waitForLoadState('networkidle');
  expect(formFetches).toEqual([]);
  await expect(trip).toBeFocused();

  await member.context.close();
});

test('a goal from a preset is closed, and «Annulla» brings it back', async ({ browser, t }) => {
  const member = await createMember(browser, t, {
    name: 'Nadia',
    email: 'nadia-goal@e2e.test',
  });
  const { page } = member;
  const goal = 'Giappone';
  // An old link of Profilo keeps its preset (review 3.5).
  await page.goto('/profile/goals?new&preset=trip');
  await expect(page).toHaveURL(/\/accounts\?newGoal&preset=trip$/);
  await page.waitForLoadState('networkidle');
  const newGoal = form(page, t('goals.newGoal'));
  await expect(newGoal.getByRole('button', { name: t('goals.presetTrip') })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await newGoal.getByLabel(t('goals.name'), { exact: true }).fill(goal);
  await newGoal.getByRole('textbox', { name: t('goals.targetLabel') }).fill('2400');
  await newGoal.getByRole('textbox', { name: t('goals.alreadySaved') }).fill('100');
  await newGoal.getByRole('button', { name: t('common.create') }).click();
  await expect(page.getByText(t('goals.createdToast', { name: goal }))).toBeVisible();
  await expect(page).toHaveURL(/\/accounts\?g=/);
  const goalId = new URL(page.url()).searchParams.get('g') ?? '';

  const goals = page.getByRole('region', { name: t('goals.title'), exact: true });
  await card(page, goal)
    .getByRole('button', { name: t('goals.close') })
    .click();
  const dialog = page.getByRole('alertdialog');
  await dialog
    .getByRole('radio', { name: new RegExp(escapeRegExp(t('goals.closeFreeHint'))) })
    .check();
  await dialog.getByRole('button', { name: t('goals.close') }).click();
  await expect(dialog).toBeHidden();
  await expect(row(goals, page, goal)).toHaveCount(0);
  // The toast's «Annulla», not the dialog's (the same word).
  await page
    .getByRole('status')
    .getByRole('button', { name: t('common.undo') })
    .click();
  await expect(row(goals, page, goal)).toBeVisible();
  await expect(card(page, goal)).toBeVisible();

  // An old link of a closed goal opens its read-only card, not «not found» in an edit card (review 3.5).
  await card(page, goal)
    .getByRole('button', { name: t('goals.close') })
    .click();
  await dialog
    .getByRole('radio', { name: new RegExp(escapeRegExp(t('goals.closeFreeHint'))) })
    .check();
  await dialog.getByRole('button', { name: t('goals.close') }).click();
  await expect(row(goals, page, goal)).toHaveCount(0);
  // The toast comes after the server's answer: the close is stored before the page leaves.
  await expect(
    page.getByRole('status').getByRole('button', { name: t('common.undo') }),
  ).toBeVisible();
  await page.goto(`/profile/goals?g=${goalId}`);
  await expect(page).toHaveURL(new RegExp(`/accounts\\?g=${escapeRegExp(goalId)}$`));
  await expect(card(page, goal).getByText(t('goals.closedBadge'), { exact: true })).toBeVisible();
  await expect(page.getByText(t('web.accounts.error_notFound'))).toHaveCount(0);
  await expect(page.getByRole('form')).toHaveCount(0);

  await member.context.close();
});

test('«Nuova transazione» of an account opens in the right card', async ({ browser, t }) => {
  const member = await createMember(browser, t, {
    name: 'Ottavio',
    email: 'ottavio-accounts@e2e.test',
  });
  const { page } = member;
  await openAccounts(page);
  await card(page, MAIN)
    .getByRole('button', { name: t('transactions.newTransaction') })
    .click();
  await expect(page).toHaveURL(/\/accounts\?a=[^&]+&tx$/);
  const newTx = card(page, t('transactions.newTransaction'));
  // The new form opens on the amount, as it does in Transazioni.
  await expect(newTx.getByRole('textbox', { name: t('txForm.amount') })).toBeFocused();
  await fillTransaction(page, t, { amount: '12', category: 'Shopping' }, newTx);
  await saveTransaction(page, t, /\/accounts\?a=[^&]+$/, newTx);
  await expect(page.getByText(t('transactions.created'))).toBeVisible();
  await expect(card(page, MAIN)).toContainText(money(98800));

  await member.context.close();
});

test('a bad value in a form link opens the form without it', async ({ browser, t }) => {
  const member = await createMember(browser, t, {
    name: 'Piero',
    email: 'piero-accounts@e2e.test',
  });
  const { page } = member;
  await openAccounts(page, '?newGoal&preset=boat');
  await expect(form(page, t('goals.newGoal'))).toBeVisible();
  await openAccounts(page, '?new&type=boat');
  await expect(page.getByRole('heading', { name: t('accounts.whichType') })).toBeVisible();

  await member.context.close();
});
