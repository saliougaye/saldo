import {
  archiveCategory,
  createTag,
  deleteTag,
  mergeTags,
  renameTag,
  reorderCategory,
  restoreCategory,
  saveCategoryForm,
  undoArchiveCategory,
  undoDeleteTag,
  undoMergeTags,
} from './adminService';
import { createRepositories } from './repositories';
import { createTestDatabase } from './testing';

const NOW = '2026-04-18T10:00:00.000Z';
const NOW_MS = Date.parse(NOW);

function setup() {
  const db = createTestDatabase();
  const clock = { now: NOW };
  const repos = createRepositories(db, () => clock.now);
  const food = repos.categories.create({
    id: 'cat-food',
    name: 'Spesa',
    direction: 'expense',
    parentId: null,
    icon: 'cart',
    colorIndex: 0,
    archivedAt: null,
    sortOrder: 0,
  });
  const market = repos.categories.create({
    id: 'cat-market',
    name: 'Supermercato',
    direction: 'expense',
    parentId: 'cat-food',
    icon: 'cart',
    colorIndex: 0,
    archivedAt: null,
    sortOrder: 1,
  });
  const other = repos.categories.create({
    id: 'cat-other',
    name: 'Altro',
    direction: 'expense',
    parentId: null,
    icon: 'tag',
    colorIndex: 1,
    archivedAt: null,
    sortOrder: 2,
  });
  return { db, repos, clock, food, market, other };
}

function expense(
  repos: ReturnType<typeof createRepositories>,
  id: string,
  categoryId: string,
  tagIds: string[] = [],
) {
  return repos.transactions.create({
    id,
    kind: 'expense',
    amount: 1000,
    date: '2026-04-10',
    accountId: 'acc-1',
    toAccountId: null,
    categoryId,
    description: id,
    note: null,
    tagIds,
    excludeFromTotals: false,
    recurrenceId: null,
  });
}

function recurrence(
  repos: ReturnType<typeof createRepositories>,
  id: string,
  categoryId: string,
  tagIds: string[] = [],
) {
  return repos.recurrences.create({
    id,
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-04-01',
    endDate: null,
    template: {
      kind: 'expense',
      amount: 1000,
      accountId: 'acc-1',
      toAccountId: null,
      categoryId,
      description: id,
      tagIds,
      excludeFromTotals: false,
    },
  });
}

describe('archiveCategory', () => {
  it('archives the category and its children', () => {
    const { db, repos } = setup();
    archiveCategory(db, repos, { categoryId: 'cat-food', moveToId: null, nowIso: NOW });
    expect(repos.categories.byId('cat-food')?.archivedAt).toBe(NOW);
    expect(repos.categories.byId('cat-market')?.archivedAt).toBe(NOW);
    expect(repos.categories.byId('cat-other')?.archivedAt).toBeNull();
  });

  it('moves the transactions when a target is given', () => {
    const { db, repos } = setup();
    expense(repos, 't1', 'cat-food');
    expense(repos, 't2', 'cat-food');
    archiveCategory(db, repos, {
      categoryId: 'cat-food',
      moveToId: 'cat-other',
      nowIso: NOW,
    });
    expect(repos.transactions.byId('t1')?.categoryId).toBe('cat-other');
    expect(repos.transactions.byId('t2')?.categoryId).toBe('cat-other');
  });

  it('leaves the transactions alone when no target is given', () => {
    const { db, repos } = setup();
    expense(repos, 't1', 'cat-food');
    archiveCategory(db, repos, { categoryId: 'cat-food', moveToId: null, nowIso: NOW });
    expect(repos.transactions.byId('t1')?.categoryId).toBe('cat-food');
  });

  it('rewrites budgets so they do not end up measuring nothing', () => {
    const { db, repos } = setup();
    repos.budgets.create({
      id: 'b1',
      name: 'Spesa',
      categoryIds: ['cat-food'],
      amount: 40000,
      period: 'period',
      alertThreshold: 90,
      rollover: false,
      icon: 'cart',
      sortOrder: 0,
    });
    archiveCategory(db, repos, {
      categoryId: 'cat-food',
      moveToId: 'cat-other',
      nowIso: NOW,
    });
    expect(repos.budgets.byId('b1')?.categoryIds).toEqual(['cat-other']);
  });

  it('de-duplicates when a budget already holds the target', () => {
    const { db, repos } = setup();
    repos.budgets.create({
      id: 'b1',
      name: 'Due',
      categoryIds: ['cat-food', 'cat-other'],
      amount: 40000,
      period: 'period',
      alertThreshold: null,
      rollover: false,
      icon: 'cart',
      sortOrder: 0,
    });
    archiveCategory(db, repos, {
      categoryId: 'cat-food',
      moveToId: 'cat-other',
      nowIso: NOW,
    });
    expect(repos.budgets.byId('b1')?.categoryIds).toEqual(['cat-other']);
  });
});

describe('saveCategoryForm (redesign 3.6)', () => {
  const form = {
    id: null,
    name: '  Palestra ',
    direction: 'expense' as const,
    icon: 'dumbbell',
    colorIndex: 4,
    parentId: null,
    budget: null,
  };

  it('creates a top-level category last among its siblings, with its own budget (D6, A4)', () => {
    const { db, repos } = setup();
    const saved = saveCategoryForm(db, repos, { ...form, budget: 5000 });
    expect(saved.name).toBe('Palestra');
    // cat-food (0) and cat-other (2) are the live top-level expense categories.
    expect(saved.sortOrder).toBe(2);
    const [budget] = repos.budgets.list();
    expect(budget?.categoryIds).toEqual([saved.id]);
    expect(budget?.amount).toBe(5000);
    expect(budget?.period).toBe('period');
    expect(budget?.alertThreshold).toBe(90);
  });

  it('removes the own budget when the amount is cleared', () => {
    const { db, repos } = setup();
    const saved = saveCategoryForm(db, repos, { ...form, budget: 5000 });
    saveCategoryForm(db, repos, { ...form, id: saved.id, budget: null });
    expect(repos.budgets.list()).toEqual([]);
  });

  it('stores the look of the parent on a subcategory, and gives it no budget (D5, F7)', () => {
    const { db, repos } = setup();
    const saved = saveCategoryForm(db, repos, { ...form, parentId: 'cat-food', budget: 5000 });
    expect(saved.icon).toBe('cart');
    expect(saved.colorIndex).toBe(0);
    expect(repos.budgets.list()).toEqual([]);
  });

  it('gives a new look of a parent to its children (F7)', () => {
    const { db, repos } = setup();
    saveCategoryForm(db, repos, {
      ...form,
      id: 'cat-food',
      name: 'Spesa',
      icon: 'basket',
      colorIndex: 7,
    });
    expect(repos.categories.byId('cat-market')?.icon).toBe('basket');
    expect(repos.categories.byId('cat-market')?.colorIndex).toBe(7);
  });

  it('refuses a parent that is not a candidate, and an empty name', () => {
    const { db, repos } = setup();
    // cat-market is a child: a child cannot have children.
    expect(() => saveCategoryForm(db, repos, { ...form, parentId: 'cat-market' })).toThrow();
    // cat-food has children: it cannot get a parent.
    expect(() =>
      saveCategoryForm(db, repos, { ...form, id: 'cat-food', parentId: 'cat-other' }),
    ).toThrow();
    expect(() => saveCategoryForm(db, repos, { ...form, name: '   ' })).toThrow();
  });

  it('keeps the stored direction on an edit', () => {
    const { db, repos } = setup();
    const saved = saveCategoryForm(db, repos, {
      ...form,
      id: 'cat-other',
      name: 'Altro',
      direction: 'income',
    });
    expect(saved.direction).toBe('expense');
  });
});

describe('archiveCategory with «Annulla» (redesign 3.6, D4)', () => {
  const LATER_MS = NOW_MS + 30_000;

  it('moves the recurrence templates too, and returns the undo', () => {
    const { db, repos } = setup();
    recurrence(repos, 'rec-1', 'cat-food');
    const undo = archiveCategory(db, repos, {
      categoryId: 'cat-food',
      moveToId: 'cat-other',
      nowIso: NOW,
    });
    expect(repos.recurrences.byId('rec-1')?.template.categoryId).toBe('cat-other');
    expect(undo?.archivedCategoryIds).toEqual(['cat-market', 'cat-food']);
    expect(undo?.moves).toEqual([
      { fromId: 'cat-food', transactionIds: [], recurrenceIds: ['rec-1'] },
    ]);
  });

  it('is refused without a target while a template uses the category (bug 3.6i)', () => {
    const { db, repos } = setup();
    recurrence(repos, 'rec-1', 'cat-other');
    expect(() =>
      archiveCategory(db, repos, { categoryId: 'cat-other', moveToId: null, nowIso: NOW }),
    ).toThrow(/moveRequired/);
    expect(repos.categories.byId('cat-other')?.archivedAt).toBeNull();
  });

  it('returns null for a category that is archived already', () => {
    const { db, repos } = setup();
    archiveCategory(db, repos, { categoryId: 'cat-food', moveToId: null, nowIso: NOW });
    expect(
      archiveCategory(db, repos, { categoryId: 'cat-food', moveToId: null, nowIso: NOW }),
    ).toBeNull();
  });

  it('refuses a target that is a child of the category', () => {
    const { db, repos } = setup();
    expect(() =>
      archiveCategory(db, repos, { categoryId: 'cat-food', moveToId: 'cat-market', nowIso: NOW }),
    ).toThrow();
  });

  it('reverts the whole archive', () => {
    const { db, repos, clock } = setup();
    expense(repos, 't1', 'cat-food');
    recurrence(repos, 'rec-1', 'cat-food');
    repos.budgets.create({
      id: 'b1',
      name: 'Due',
      categoryIds: ['cat-food', 'cat-other'],
      amount: 40000,
      period: 'period',
      alertThreshold: null,
      rollover: false,
      icon: 'cart',
      sortOrder: 0,
    });
    const undo = archiveCategory(db, repos, {
      categoryId: 'cat-food',
      moveToId: 'cat-other',
      nowIso: NOW,
    });
    if (undo === null) throw new Error('expected an undo');
    clock.now = '2026-04-18T10:01:00.000Z';
    expect(undoArchiveCategory(db, repos, undo, LATER_MS)).toBe(true);
    expect(repos.categories.byId('cat-food')?.archivedAt).toBeNull();
    expect(repos.categories.byId('cat-market')?.archivedAt).toBeNull();
    expect(repos.transactions.byId('t1')?.categoryId).toBe('cat-food');
    expect(repos.recurrences.byId('rec-1')?.template.categoryId).toBe('cat-food');
    expect(repos.budgets.byId('b1')?.categoryIds).toEqual(['cat-food', 'cat-other']);
  });

  it('is refused after a change to a moved row, and after the window', () => {
    const { db, repos } = setup();
    expense(repos, 't1', 'cat-food');
    const undo = archiveCategory(db, repos, {
      categoryId: 'cat-food',
      moveToId: 'cat-other',
      nowIso: NOW,
    });
    if (undo === null) throw new Error('expected an undo');
    expect(undoArchiveCategory(db, repos, undo, NOW_MS + 2 * 60_000)).toBe(false);
    repos.transactions.update('t1', { categoryId: 'cat-market' });
    expect(undoArchiveCategory(db, repos, undo, LATER_MS)).toBe(false);
    expect(repos.categories.byId('cat-food')?.archivedAt).toBe(NOW);
  });

  // `canUndoArchiveCategory` compares `archivedAt` of every archived row with the one instant of the token. The
  // service writes that instant on the category and on each child, even when the repository clock moves on during
  // the transaction: a per-row stamp would make every undo of a category with children fail.
  it('stamps one instant on the category and its children, even when the clock moves', () => {
    const { db, repos, clock } = setup();
    expense(repos, 't1', 'cat-food');
    clock.now = '2026-04-18T10:00:07.000Z';
    const undo = archiveCategory(db, repos, {
      categoryId: 'cat-food',
      moveToId: 'cat-other',
      nowIso: NOW,
    });
    if (undo === null) throw new Error('expected an undo');
    expect(undo.archivedAt).toBe(NOW);
    expect(repos.categories.byId('cat-food')?.archivedAt).toBe(NOW);
    expect(repos.categories.byId('cat-market')?.archivedAt).toBe(NOW);
    expect(undoArchiveCategory(db, repos, undo, LATER_MS)).toBe(true);
    expect(repos.transactions.byId('t1')?.categoryId).toBe('cat-food');
  });

  it('is refused after a later write to an archived row', () => {
    const { db, repos } = setup();
    expense(repos, 't1', 'cat-food');
    const undo = archiveCategory(db, repos, {
      categoryId: 'cat-food',
      moveToId: 'cat-other',
      nowIso: NOW,
    });
    if (undo === null) throw new Error('expected an undo');
    // «Ripristina» from Categorie archiviate, before the toast goes.
    expect(restoreCategory(repos, 'cat-food')).toBe(true);
    expect(undoArchiveCategory(db, repos, undo, LATER_MS)).toBe(false);
    // The refused undo writes nothing: the move stays.
    expect(repos.transactions.byId('t1')?.categoryId).toBe('cat-other');
    expect(repos.categories.byId('cat-market')?.archivedAt).toBe(NOW);
  });
});

describe('restoreCategory', () => {
  it('refuses a child while its parent is archived', () => {
    const { db, repos } = setup();
    archiveCategory(db, repos, { categoryId: 'cat-food', moveToId: null, nowIso: NOW });
    expect(restoreCategory(repos, 'cat-market')).toBe(false);
    expect(restoreCategory(repos, 'cat-food')).toBe(true);
    expect(restoreCategory(repos, 'cat-market')).toBe(true);
    expect(repos.categories.byId('cat-market')?.archivedAt).toBeNull();
  });
});

describe('reorderCategory (F8)', () => {
  it('moves a category among its siblings only', () => {
    const { db, repos } = setup();
    reorderCategory(db, repos, 'cat-other', -1);
    expect(repos.categories.byId('cat-other')?.sortOrder).toBe(0);
    expect(repos.categories.byId('cat-food')?.sortOrder).toBe(1);
    // The child is not a sibling of the top level: it keeps its place.
    expect(repos.categories.byId('cat-market')?.sortOrder).toBe(1);
  });

  it('does nothing at the end of the list', () => {
    const { db, repos } = setup();
    reorderCategory(db, repos, 'cat-food', -1);
    expect(repos.categories.byId('cat-food')?.sortOrder).toBe(0);
    expect(repos.categories.byId('cat-other')?.sortOrder).toBe(2);
  });
});

describe('createTag and renameTag (F10)', () => {
  it('keeps the name as typed, without the spaces at the ends', () => {
    const { repos } = setup();
    expect(createTag(repos, '  Vacanza Grecia ').name).toBe('Vacanza Grecia');
  });

  it('refuses a name that another live tag has, ignoring case', () => {
    const { repos } = setup();
    createTag(repos, 'Regalo');
    const other = createTag(repos, 'Lavoro');
    expect(() => createTag(repos, 'regalo')).toThrow();
    expect(() => renameTag(repos, other.id, 'REGALO')).toThrow();
    expect(() => createTag(repos, '  ')).toThrow();
  });

  it('lets a tag change the case of its own name', () => {
    const { repos } = setup();
    const tag = createTag(repos, 'regalo');
    expect(renameTag(repos, tag.id, 'Regalo').name).toBe('Regalo');
  });
});

describe('mergeTags with «Annulla» (redesign 3.6, D4, F11)', () => {
  it('replaces the source on transactions and recurrence templates, once', () => {
    const { db, repos } = setup();
    repos.tags.create({ id: 'tag-a', name: 'Vacanza' });
    repos.tags.create({ id: 'tag-b', name: 'Viaggi' });
    expense(repos, 't1', 'cat-food', ['tag-a', 'tag-b']);
    recurrence(repos, 'rec-1', 'cat-food', ['tag-a']);
    const undo = mergeTags(db, repos, 'tag-a', 'tag-b');
    expect(repos.transactions.byId('t1')?.tagIds).toEqual(['tag-b']);
    expect(repos.recurrences.byId('rec-1')?.template.tagIds).toEqual(['tag-b']);
    expect(repos.tags.byId('tag-a')?.deletedAt).toBe(NOW);
    expect(undo.mergedAt).toBe(NOW);
  });

  it('refuses to merge a tag into itself', () => {
    const { db, repos } = setup();
    repos.tags.create({ id: 'tag-a', name: 'A' });
    expect(() => mergeTags(db, repos, 'tag-a', 'tag-a')).toThrow();
    expect(repos.tags.byId('tag-a')?.deletedAt).toBeNull();
  });

  it('reverts the whole merge', () => {
    const { db, repos, clock } = setup();
    repos.tags.create({ id: 'tag-a', name: 'Vacanza' });
    repos.tags.create({ id: 'tag-b', name: 'Viaggi' });
    expense(repos, 't1', 'cat-food', ['tag-a', 'tag-b']);
    recurrence(repos, 'rec-1', 'cat-food', ['tag-a']);
    const undo = mergeTags(db, repos, 'tag-a', 'tag-b');
    clock.now = '2026-04-18T10:01:00.000Z';
    expect(undoMergeTags(db, repos, undo, NOW_MS + 30_000)).toBe(true);
    expect(repos.tags.byId('tag-a')?.deletedAt).toBeNull();
    expect(repos.transactions.byId('t1')?.tagIds).toEqual(['tag-a', 'tag-b']);
    expect(repos.recurrences.byId('rec-1')?.template.tagIds).toEqual(['tag-a']);
  });

  it('is refused when a live tag took the name since, or a row changed', () => {
    const { db, repos } = setup();
    repos.tags.create({ id: 'tag-a', name: 'Vacanza' });
    repos.tags.create({ id: 'tag-b', name: 'Viaggi' });
    expense(repos, 't1', 'cat-food', ['tag-a']);
    const undo = mergeTags(db, repos, 'tag-a', 'tag-b');
    repos.tags.create({ id: 'tag-c', name: 'vacanza' });
    expect(undoMergeTags(db, repos, undo, NOW_MS + 30_000)).toBe(false);
    repos.tags.remove('tag-c');
    repos.transactions.update('t1', { tagIds: [] });
    expect(undoMergeTags(db, repos, undo, NOW_MS + 30_000)).toBe(false);
    expect(repos.tags.byId('tag-a')?.deletedAt).not.toBeNull();
  });
});

describe('deleteTag with «Annulla» (redesign 3.6, D4, F11)', () => {
  it('removes the tag from every row and keeps the rows', () => {
    const { db, repos } = setup();
    repos.tags.create({ id: 'tag-a', name: 'A' });
    repos.tags.create({ id: 'tag-b', name: 'B' });
    expense(repos, 't1', 'cat-food', ['tag-a', 'tag-b']);
    recurrence(repos, 'rec-1', 'cat-food', ['tag-a']);
    deleteTag(db, repos, 'tag-a');
    expect(repos.transactions.byId('t1')?.tagIds).toEqual(['tag-b']);
    expect(repos.transactions.byId('t1')?.deletedAt).toBeNull();
    expect(repos.recurrences.byId('rec-1')?.template.tagIds).toEqual([]);
    expect(repos.tags.byId('tag-a')?.deletedAt).toBe(NOW);
  });

  it('reverts the whole delete, and refuses it after the window', () => {
    const { db, repos } = setup();
    repos.tags.create({ id: 'tag-a', name: 'A' });
    expense(repos, 't1', 'cat-food', ['tag-a']);
    const undo = deleteTag(db, repos, 'tag-a');
    expect(undoDeleteTag(db, repos, undo, NOW_MS + 2 * 60_000)).toBe(false);
    expect(undoDeleteTag(db, repos, undo, NOW_MS + 30_000)).toBe(true);
    expect(repos.tags.byId('tag-a')?.deletedAt).toBeNull();
    expect(repos.transactions.byId('t1')?.tagIds).toEqual(['tag-a']);
  });
});
