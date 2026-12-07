import type { Locator, Page } from '@playwright/test';
import { plural } from '@saldo/i18n';
import type { Translate } from '@saldo/i18n/translate';
import { expect, test } from './fixtures';
import { addTransaction, money } from './support/ledger';
import { createMember } from './support/members';
import { literal, txRow } from './support/txPage';

const SHOPPING = 'Shopping';

// The pace of a budget reaches 100 % on the last day of its period (a month), and the steps below need it under.
const today = new Date();
const lastDayOfMonth =
  new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() === today.getDate();

/** A budget row of Profilo → Budget: a button that opens its form in place of the list. */
function budgetRow(page: Page, name: string): Locator {
  return page
    .getByRole('main')
    .getByRole('button')
    .filter({ has: page.getByText(name, { exact: true }) });
}

/** A row of Categorie or Tag: a button in `main` that holds the name as its own text. */
function nameRow(page: Page, name: string): Locator {
  return page.getByRole('main').locator(`[data-name="${name}"]`).getByRole('button').first();
}

/** The names of the children of a parent, in their order on the page. */
async function childOrder(page: Page, t: Translate, parent: string): Promise<string[]> {
  return page
    .getByRole('group', { name: t('categories.inParent', { name: parent }) })
    .locator('[data-name]')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-name') ?? ''));
}

test('a budget reads on track, over pace and over its limit as the spending grows, and it is deleted', async ({
  browser,
  t,
}) => {
  test.skip(lastDayOfMonth, 'the pace reaches the limit on the last day of the month');
  const member = await createMember(browser, t, {
    name: 'Giorgia',
    email: 'giorgia-budget@e2e.test',
  });
  const { page } = member;

  await page.goto('/profile/budgets');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText(t('budgets.empty'), { exact: true })).toBeVisible();
  await page.getByRole('button', { name: t('budgets.newBudget') }).click();
  await expect(page).toHaveURL(/\/profile\/budgets\?new$/);
  const form = page.getByRole('form', { name: t('budgets.newBudget') });
  await expect(form.getByRole('heading', { name: t('budgets.newBudget') })).toBeFocused();

  // The live box names what is missing, the category first; «Crea» waits for both.
  const create = form.getByRole('button', { name: t('common.create') });
  await expect(create).toBeDisabled();
  const live = form.getByRole('status');
  await expect(live).toContainText(t('budgets.missing_categories'));
  const tile = form.getByRole('radio', { name: SHOPPING, exact: true });
  await tile.click();
  await expect(tile).toHaveAttribute('aria-checked', 'true');
  await expect(live).toContainText(t('budgets.missing_amount'));
  await expect(create).toBeDisabled();

  await form.getByRole('textbox', { name: t('budgets.limitLabel') }).fill('100');
  await expect(live).toContainText(t('targets.inLine'));
  await create.click();
  await expect(
    page.getByText(t('budgets.createdToast', { name: SHOPPING, amount: money(10000) })),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/profile\/budgets$/);

  // Nothing spent yet: on track, the whole limit left. The closed form gives the focus back to the row.
  const row = budgetRow(page, SHOPPING);
  await expect(row).toBeFocused();
  await expect(row).toContainText(t('targets.inLine'));
  // The mockup's line: «0 € di 100 € · in linea».
  await expect(row).toContainText(t('targets.spentOf', { amount: money(0), limit: money(10000) }));

  // A category belongs to one budget: its tile is off in a second one, and the form says why.
  await page.getByRole('button', { name: t('budgets.newBudget') }).click();
  const second = page.getByRole('form', { name: t('budgets.newBudget') });
  await expect(second.getByRole('radio', { name: new RegExp(`^${SHOPPING}`) })).toBeDisabled();
  await expect(second).toContainText(t('budgets.takenNote_one', { names: SHOPPING }));
  await second.getByRole('button', { name: t('common.cancel') }).click();

  // The whole limit spent, early in the month: the ratio is ahead of the pace, still under the limit.
  await addTransaction(page, t, {
    amount: '100',
    description: 'Scarpe',
    category: SHOPPING,
  });
  await page.goto('/profile/budgets');
  await expect(row).toContainText(t('targets.overPaceMeta'));
  // How far over the pace is in the row's name, for a screen reader (`targets.itemLabel`).
  await expect(row).toHaveAccessibleName(literal(t('targets.overPaceBy', { amount: '' }).trim()));
  await expect(row).toContainText(
    t('targets.spentOf', { amount: money(10000), limit: money(10000) }),
  );
  await expect(row).not.toContainText(t('targets.overLimitMeta'));

  // 20 more is over the limit, and the row says by how much.
  await addTransaction(page, t, { amount: '20', description: 'Cintura', category: SHOPPING });
  await page.goto('/profile/budgets');
  await page.waitForLoadState('networkidle');
  await expect(row).toContainText(t('targets.overLimitMeta'));
  await expect(row).toHaveAccessibleName(
    literal(t('targets.overLimitBy', { amount: money(2000) })),
  );

  // Deleting asks first; the transactions stay. «Annulla» brings the budget back, with its form.
  await row.click();
  const edit = page.getByRole('form', { name: t('budgets.editBudget') });
  await edit.getByRole('button', { name: t('budgets.deleteBudget') }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText(t('budgets.deleteTitle', { name: SHOPPING }));
  await dialog.getByRole('button', { name: t('common.delete'), exact: true }).click();
  await expect(page).toHaveURL(/\/profile\/budgets$/);
  await expect(page.getByText(t('budgets.deletedToast', { name: SHOPPING }))).toBeVisible();
  await expect(row).toHaveCount(0);
  await page
    .getByRole('status')
    .getByRole('button', { name: t('common.undo') })
    .click();
  await expect(page).toHaveURL(/\/profile\/budgets\?b=/);
  await edit.getByRole('button', { name: t('common.cancel') }).click();
  await expect(row).toBeVisible();

  // Deleted for good this time.
  await row.click();
  await edit.getByRole('button', { name: t('budgets.deleteBudget') }).click();
  await dialog.getByRole('button', { name: t('common.delete'), exact: true }).click();
  await expect(row).toHaveCount(0);
  await page.goto('/transactions');
  await expect(txRow(page, 'Scarpe')).toBeVisible();

  await member.context.close();
});

/** The names of the category rows in the order the list shows them (a row's first line). */

test('archive a category with move, undo it, and restore an archived one', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Hugo',
    email: 'hugo-categories@e2e.test',
  });
  const { page } = member;
  const uses = (count: number) => plural(t, 'it', 'categories.uses', count);

  await addTransaction(page, t, { amount: '30', description: 'Palestra', category: 'Sport' });
  await page.goto('/profile/categories');
  await expect(nameRow(page, 'Sport')).toContainText(uses(1));

  const archiveSport = async () => {
    await nameRow(page, 'Sport').click();
    const form = page.getByRole('form', { name: t('categories.editCategory') });
    await form.getByRole('button', { name: t('categories.archive') }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText(t('categories.archiveTitle'));
    // The confirm counts what moves (3.6i, U5).
    await expect(dialog).toContainText(
      t('categories.archiveMoveUsesBody', {
        name: 'Sport',
        uses: plural(t, 'it', 'transactions.periodCount', 1),
      }),
    );
    const confirm = dialog.getByRole('button', { name: t('categories.moveAndArchive') });
    await expect(confirm).toBeDisabled();
    await dialog
      .getByRole('group', { name: t('categories.moveTo') })
      .getByRole('button', { name: 'Salute', exact: true })
      .click();
    await confirm.click();
    await expect(
      page.getByText(plural(t, 'it', 'categories.movedArchivedToast', 1, { name: 'Sport' })),
    ).toBeVisible();
    await expect(nameRow(page, 'Sport')).toHaveCount(0);
    await expect(nameRow(page, 'Salute')).toContainText(uses(1));
  };

  // «Annulla» puts the category and its transaction back (D4).
  await archiveSport();
  await page.getByRole('button', { name: t('common.undo') }).click();
  await expect(nameRow(page, 'Sport')).toContainText(uses(1));

  // Archive again, and the transaction follows the move.
  await archiveSport();
  await page.goto('/transactions');
  await expect(txRow(page, 'Palestra')).toContainText('Salute');

  // A category that nothing uses is archived without a target.
  await page.goto('/profile/categories');
  await nameRow(page, 'Formazione').click();
  await page
    .getByRole('form', { name: t('categories.editCategory') })
    .getByRole('button', { name: t('categories.archive') })
    .click();
  const plain = page.getByRole('alertdialog');
  await expect(plain).toContainText(t('categories.archiveUnusedTitle', { name: 'Formazione' }));
  await plain.getByRole('button', { name: t('categories.archive'), exact: true }).click();
  await expect(nameRow(page, 'Formazione')).toHaveCount(0);

  // A category with a budget and no transaction asks for a target too (bug 3.6i: it archived and left the budget).
  const expenses = page.getByRole('region', { name: t('categories.expenses') });
  await expenses.getByRole('button', { name: t('categories.newShort') }).click();
  const form = page.getByRole('form', { name: t('categories.newCategory') });
  await form.getByLabel(t('categories.name'), { exact: true }).fill('Corsi');
  await form.getByRole('textbox', { name: t('categories.budgetOptional') }).fill('50');
  await form.getByRole('button', { name: t('common.create') }).click();
  await expect(page.getByText(t('categories.createdToast', { name: 'Corsi' }))).toBeVisible();
  await nameRow(page, 'Corsi').click();
  await page
    .getByRole('form', { name: t('categories.editCategory') })
    .getByRole('button', { name: t('categories.archive') })
    .click();
  const budgeted = page.getByRole('alertdialog');
  await expect(budgeted).toContainText(t('categories.archiveTitle'));
  await expect(budgeted).toContainText(
    t('categories.archiveMoveUsesBody', {
      name: 'Corsi',
      uses: plural(t, 'it', 'categories.usesBudgets', 1),
    }),
  );
  const moveCorsi = budgeted.getByRole('button', { name: t('categories.moveAndArchive') });
  await expect(moveCorsi).toBeDisabled();
  await budgeted
    .getByRole('group', { name: t('categories.moveTo') })
    .getByRole('button', { name: 'Salute', exact: true })
    .click();
  await moveCorsi.click();
  await expect(page.getByText(t('categories.archivedToast', { name: 'Corsi' }))).toBeVisible();
  await expect(nameRow(page, 'Corsi')).toHaveCount(0);

  // Both wait in the archived list; «Ripristina» returns one of them.
  await page
    .getByRole('main')
    .getByRole('button', { name: t('categories.archived') })
    .click();
  const archived = page.getByRole('region', { name: t('categories.archived') });
  await expect(archived.getByText('Formazione', { exact: true })).toBeVisible();
  await archived
    .locator('[data-name="Sport"]')
    .getByRole('button', { name: t('common.restore') })
    .click();
  await expect(page.getByText(t('categories.restored', { name: 'Sport' }))).toBeVisible();
  await page.getByRole('button', { name: t('categories.title'), exact: true }).click();
  await expect(nameRow(page, 'Sport')).toBeVisible();
  await expect(nameRow(page, 'Formazione')).toHaveCount(0);

  await member.context.close();
});

test('a new category is listed under its parent and the arrows reorder it within its siblings', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Ilaria',
    email: 'ilaria-reorder@e2e.test',
  });
  const { page } = member;

  await page.goto('/profile/categories');
  const expenses = page.getByRole('region', { name: t('categories.expenses') });
  await expenses.getByRole('button', { name: t('categories.newShort') }).click();
  const form = page.getByRole('form', { name: t('categories.newCategory') });
  await form.getByRole('button', { name: t('common.create') }).click();
  await expect(form.getByRole('alert')).toContainText(t('categories.missing_name'));
  await form.getByLabel(t('categories.name'), { exact: true }).fill('Animali');
  await form
    .getByRole('group', { name: t('categories.inside') })
    .getByRole('button', { name: 'Casa', exact: true })
    .click();
  // D5: a subcategory shows no icon or colour picker, only the hint.
  await expect(form).toContainText(t('categories.subcategoryLookHint', { name: 'Casa' }));
  await form.getByRole('button', { name: t('common.create') }).click();
  await expect(page.getByText(t('categories.createdToast', { name: 'Animali' }))).toBeVisible();

  // A child follows its parent, after the children it already has.
  await expect
    .poll(() => childOrder(page, t, 'Casa'))
    .toEqual(['Affitto', 'Manutenzione', 'Animali']);

  await expenses.getByRole('button', { name: t('categories.reorder') }).click();
  await page.getByRole('button', { name: t('categories.moveUp', { name: 'Animali' }) }).click();
  await expect
    .poll(() => childOrder(page, t, 'Casa'))
    .toEqual(['Affitto', 'Animali', 'Manutenzione']);
  await expect(
    page.getByRole('button', { name: t('categories.moveUp', { name: 'Affitto' }) }),
  ).toBeDisabled();

  await member.context.close();
});

test('a tag is created, refused when it exists, and renamed', async ({ browser, t }) => {
  const member = await createMember(browser, t, {
    name: 'Jacopo',
    email: 'jacopo-tags@e2e.test',
  });
  const { page } = member;

  await page.goto('/profile/tags');
  await expect(page.getByText(t('tags.empty'), { exact: true })).toBeVisible();
  await page.getByRole('button', { name: t('tags.newTag') }).click();
  const form = page.getByRole('form', { name: t('tags.newTag') });
  await form.getByRole('button', { name: t('common.create') }).click();
  await expect(form.getByRole('alert')).toContainText(t('tags.missing_name'));
  await form.getByLabel(t('tags.name'), { exact: true }).fill('Viaggi');
  await form.getByRole('button', { name: t('common.create') }).click();
  await expect(page.getByText(t('tags.createdToast', { name: 'Viaggi' }))).toBeVisible();
  await expect(nameRow(page, 'Viaggi')).toContainText(plural(t, 'it', 'tags.uses', 0));

  // The same name in another case is refused before anything is sent (C7).
  await page.getByRole('button', { name: t('tags.newTag') }).click();
  const again = page.getByRole('form', { name: t('tags.newTag') });
  await again.getByLabel(t('tags.name'), { exact: true }).fill('viaggi');
  await again.getByRole('button', { name: t('common.create') }).click();
  await expect(again.getByRole('alert')).toContainText(t('tags.missing_taken'));
  await again.getByRole('button', { name: t('common.cancel') }).click();
  await expect(again).toHaveCount(0);

  await nameRow(page, 'Viaggi').click();
  const edit = page.getByRole('form', { name: t('tags.editTag') });
  await edit.getByLabel(t('tags.name'), { exact: true }).fill('Viaggi 2026');
  await edit.getByRole('button', { name: t('common.save') }).click();
  await expect(page.getByText(t('transactions.changesSaved'))).toBeVisible();
  await expect(nameRow(page, 'Viaggi 2026')).toBeVisible();
  await expect(nameRow(page, 'Viaggi')).toHaveCount(0);

  await member.context.close();
});

/** The number in a row's «N voci». */
async function usesOf(row: Locator): Promise<number> {
  const text = await row.innerText();
  return Number(/\d+/.exec(text)?.[0]);
}

test('merging a tag moves its transactions into the other tag, and «Annulla» splits them again', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Katia',
    email: 'katia-merge@e2e.test',
    seed: true,
  });
  const { page } = member;

  await page.goto('/profile/tags');
  const famiglia = await usesOf(nameRow(page, 'Famiglia'));
  const vacanze = await usesOf(nameRow(page, 'Vacanze'));
  expect(famiglia).toBeGreaterThan(0);
  expect(vacanze).toBeGreaterThan(0);

  await nameRow(page, 'Famiglia').click();
  await page
    .getByRole('form', { name: t('tags.editTag') })
    .getByRole('button', { name: t('tags.mergeInto') })
    .click();
  const dialog = page.getByRole('alertdialog');
  await dialog
    .getByRole('group', { name: t('tags.mergeInto') })
    .getByRole('button', { name: 'Vacanze', exact: true })
    .click();
  await dialog.getByRole('button', { name: t('tags.merge'), exact: true }).click();
  await expect(
    page.getByText(t('tags.mergedToast', { name: 'Famiglia', target: 'Vacanze' })),
  ).toBeVisible();
  await expect(nameRow(page, 'Famiglia')).toHaveCount(0);
  // A transaction with both tags counts once.
  expect(await usesOf(nameRow(page, 'Vacanze'))).toBeGreaterThanOrEqual(
    Math.max(famiglia, vacanze),
  );

  await page.getByRole('button', { name: t('common.undo') }).click();
  await expect(nameRow(page, 'Famiglia')).toBeVisible();
  await expect.poll(() => usesOf(nameRow(page, 'Famiglia'))).toBe(famiglia);
  await expect.poll(() => usesOf(nameRow(page, 'Vacanze'))).toBe(vacanze);

  await member.context.close();
});

test('deleting a tag removes it from its transactions and leaves them in place', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Livia',
    email: 'livia-tag-delete@e2e.test',
  });
  const { page } = member;

  await addTransaction(page, t, {
    amount: '40',
    description: 'Pranzo',
    category: 'Ristoranti',
    tag: 'Rimborso',
  });
  await page.goto('/profile/tags');
  const remove = async () => {
    await nameRow(page, 'Rimborso').click();
    await page
      .getByRole('form', { name: t('tags.editTag') })
      .getByRole('button', { name: t('tags.delete') })
      .click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText(plural(t, 'it', 'tags.deleteNote', 1));
    await dialog.getByRole('button', { name: t('tags.delete') }).click();
    await expect(page.getByText(t('tags.deletedToast', { name: 'Rimborso' }))).toBeVisible();
    await expect(nameRow(page, 'Rimborso')).toHaveCount(0);
  };

  await remove();
  await page.getByRole('button', { name: t('common.undo') }).click();
  await expect(nameRow(page, 'Rimborso')).toContainText(plural(t, 'it', 'tags.uses', 1));

  await remove();
  await page.goto('/transactions');
  await expect(txRow(page, 'Pranzo')).toBeVisible();
  await expect(txRow(page, 'Pranzo')).not.toContainText('Rimborso');

  await member.context.close();
});
