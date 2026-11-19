# The server stores each entity in its own table

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** replace the generic `sync_rows` table (one `jsonb` body for each row) with eight typed Postgres tables, one
for each synced entity. The tables mirror the phone's SQLite tables. The sync protocol does not change.

**Spec:** `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`, D11 and §17.1.2. Task 1 changes both. A guide with
diagrams of the target schema is in `docs/server-normalized-schema/index.html` (not committed; open it if it is on your
machine).

**Architecture:** one new module, `src/server/storage/entityStore.ts`, holds every read and write of the entity tables.
Push, pull, the projection (`userData/`), `writeChanges` and the admin code call it. They never touch the tables
directly, except for the attachment ids in `admin/accounts.ts`. Each table has the five sync columns of `sync_rows`
(`user_id`, `updated_at`, `deleted_at`, `seq` and the key) plus one column for each field of the entity. Three
migrations move the data: create the tables, copy the rows, drop `sync_rows`.

**Tech Stack:** Drizzle ORM 0.45 (`drizzle-orm/pg-core`), drizzle-kit 0.31, PGlite for tests, Vitest, Zod 4 schemas in
`@saldo/core`.

---

## Decisions

1. **The tables mirror the phone.** Same table names, same columns, same Drizzle property names as
   `apps/mobile/src/db/schema.ts`. The phone-only columns stay on the phone: `sync_state`, `local_uri`, `blob_state`.
   `kv` is not synced and has no server table.
2. **The Drizzle property names equal the Zod field names.** `transactions.accountId` is the column `account_id`. The
   codec between an entity and a row is then a copy plus a conversion of the timestamps. No per-entity mapper exists.
3. **Arrays stay in the row.** `transactions.tagIds` and `budgets.categoryIds` are `text[]` columns, not bridge tables.
   LWW decides a whole row, so a bridge table would need a delete and a re-insert on each winning push. `text[]` keeps
   one upsert for each row. Search a tag with `'tag-1' = ANY(tag_ids)`.
4. **`recurrences.template` stays `jsonb`.** The server never queries it. It passes it to `@saldo/core`.
5. **No foreign keys between entity tables.** The sync delivers rows in any order, and tombstones never go away. A
   foreign key would refuse a correct row. The only foreign key is `user_id → user.id ON DELETE CASCADE`, as today.
6. **No `CHECK` constraints on enums.** The push validates every row with `entitySchemas` before it writes. A `CHECK`
   adds a second migration for each new enum value and catches nothing new.
7. **`seq` stays global.** All eight tables take `nextval('sync_seq')`. The phone keeps one cursor.
8. **Types:** an ISO timestamp is `timestamptz` (`createdAt`, `deletedAt`, `archivedAt`, `onboardingCompletedAt`). A
   `LocalDate` is `date` with `mode: 'string'`. Money is `bigint` with `mode: 'number'`. A boolean is `boolean`. An
   HLC is `text`.
9. **The push stores the parsed entity, not the body as sent.** Today `sync_rows.data` keeps a field that the server
   does not know. After this change such a field has no column and is lost. Accepted: `SYNC_SCHEMA_VERSION` already
   refuses a phone with a different schema (§8.1).
10. **A timestamp comes back with milliseconds.** `2026-11-14T17:40:00Z` comes back as `2026-11-14T17:40:00.000Z`.
    Nobody compares these fields as text. `deleted_at` already works this way.
11. **The pull reads in two steps.** First a `UNION ALL` of `(entity, id, seq)` over the eight tables, ordered by
    `seq`, with the limit. Then one `SELECT … WHERE id IN (…)` for each entity in the page. Each step uses an index.
12. **When.** Do this before the first store release (0.9). After 0.9 the copy migration moves real data, and shared
    finances (0.6) changes the key of every entity table instead of one table. Update ROADMAP §0.6 in Task 1.
13. **The tRPC plan (`2026-11-19-web-trpc-foundation.md`) is not affected.** It reads through `loadUserData`, and the projection keeps
    its signature.

## Files

| File | Change |
|---|---|
| `apps/web/src/server/db/entityTables.ts` | **Create.** The eight `pgTable` definitions and `entityTables`. |
| `apps/web/src/server/db/schema.ts` | Re-export the tables, add them to `schema`. Later remove `syncRows`. |
| `apps/web/src/server/db/execute.ts` | **Create.** `rowsOf`: the rows of a `db.execute` result, for `pg` and PGlite. |
| `apps/web/src/server/db/syncSequence.ts` | Use `rowsOf`. |
| `apps/web/src/server/storage/entityStore.ts` | **Create.** Codec, upsert with LWW, loads, lock, paged changes, delete, count. |
| `apps/web/src/server/storage/entityStore.test.ts` | **Create.** Round trip of each entity, LWW, paging over tables. |
| `apps/web/src/server/test/entities.ts` | **Create.** One valid row of each entity, and `seedEntity`. |
| `apps/web/src/server/sync/push.ts`, `pull.ts`, `epoch.ts` | Call the store. |
| `apps/web/src/server/userData/read.ts`, `row.ts`, `attachment.ts` | Call the store. |
| `apps/web/src/server/write/writeChanges.ts` | Lock with `lockRow`. |
| `apps/web/src/server/admin/accounts.ts`, `auth/admin.ts`, `auth/mailCallbacks.ts` | Call the store or `attachments`. |
| `apps/web/src/server/test/harness.ts` | Truncate the new tables. |
| `apps/web/drizzle/0008_*.sql`, `0009_copy_sync_rows.sql`, `0010_*.sql` | Create tables, copy rows, drop `sync_rows`. |
| `apps/web/src/server/db/copySyncRows.test.ts` | **Create.** Migrates a database that `0007` filled. |
| Nine test files that insert into `sync_rows` | Seed with `seedEntity`. |
| Spec, `README.md`, `ROADMAP.md`, plans `README.md` | Record the decision. |

Migration numbers assume `0007` is the last one. If another branch added a migration first, use the next free numbers
and change the tag `0007_bizarre_impossible_man` in Task 8 to the last tag before yours.

---

### Task 0: Branch

- [ ] **Step 1: Make the branch**

```bash
git switch main && git pull && git switch -c storage/entity-tables
```

---

### Task 1: Record the decision

**Files:**
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` (D11 row near line 68; §17.1.2 bullet «Storage stays `sync_rows`»)
- Modify: `README.md:14`, `ROADMAP.md` (§0.6, the paragraphs that name the key of `sync_rows`)
- Modify: `docs/superpowers/plans/README.md` (add a section after «Web redesign»)

- [ ] **Step 1: Replace the D11 row**

Replace the whole row that starts with `| D11 |` by:

```markdown
| D11 | Server stores each synced entity in **its own typed table** (`settings`, `accounts`, `categories`, `tags`, `transactions`, `recurrences`, `budgets`, `attachments`), validated by `@saldo/core` Zod schemas | Changed 2026-11-19 (was one generic `sync_rows` table with a `jsonb` body). The tables mirror the phone's SQLite tables. A self-hoster can read the data with SQL. Each table keeps the sync columns of §8, so push, pull and LWW do not change. |
```

- [ ] **Step 2: Replace the storage bullet of §17.1.2**

Replace the bullet that starts with `- **Storage stays \`sync_rows\`` (and the sentences of that bullet) by:

```markdown
- **Storage is one table for each entity (D11, changed 2026-11-19).** `src/server/storage/entityStore.ts` is the only
  module that reads or writes these tables. Arrays (`tagIds`, `categoryIds`) are `text[]` columns, and
  `recurrences.template` is `jsonb`. There are no foreign keys between entity tables, because the sync delivers rows
  in any order. The projection still loads all of the user's data on every request. When that starts to show, the
  options are, in order of cost: a cache keyed on the user's highest `seq`; loading transactions by date window
  (the `transactions_user_date` index exists). Pages ask the projection for data and never touch storage.
```

In the same section, replace each other mention of `sync_rows` with «the entity tables». Do not change the history
notes that say what was true at the time («As built (0.3d)»).

- [ ] **Step 3: Update README and ROADMAP**

In `README.md:14`, replace `key of the \`sync_rows\` table` with `key of the entity tables`.

In `ROADMAP.md`, in §0.6 («After the first store release…»), replace `the key of \`sync_rows\`` with
`the key of the entity tables`, and replace `(\`sync_rows\` is keyed \`(user_id, entity, id)\` and the pull is
\`where user_id = ?\`)` with `(each entity table is keyed \`(user_id, id)\` and the pull is \`where user_id = ?\` on
each table)`. Keep the dated history paragraphs at lines 30–42 as they are.

- [ ] **Step 4: Add the phase to the plans README**

Add after the «Web redesign» section of `docs/superpowers/plans/README.md`:

```markdown
### Server entity tables 🚧 planned

Plan: `2026-11-19-server-entity-tables.md`. The server stores each synced entity in its own table, as the phone does,
instead of one `sync_rows` table with a `jsonb` body (D11, changed 2026-11-19). The sync protocol does not change.
Do it before the first store release (0.9).

**Acceptance:** `pnpm lint`, `pnpm typecheck` and `pnpm test` pass. `git grep -n syncRows apps/web/src apps/web/app`
finds nothing. A database that `0007` filled migrates, and `readUserData` gives back the same data. A phone pushes and
pulls against the migrated server.
```

- [ ] **Step 5: Commit**

```bash
git add docs/superpowers/specs/2026-09-10-saldo-poc-spec.md README.md ROADMAP.md docs/superpowers/plans/README.md
git commit -m "docs: D11 changed, one table for each synced entity"
```

---

### Task 2: The entity tables

**Files:**
- Create: `apps/web/src/server/db/entityTables.ts`
- Modify: `apps/web/src/server/db/schema.ts`
- Create (generated): `apps/web/drizzle/0008_*.sql`

No test in this task: a table definition is not logic. Task 4 tests the tables through the store.

- [ ] **Step 1: Write the tables**

`apps/web/src/server/db/entityTables.ts`:

```ts
import type {
  AccountType,
  Attachment,
  BudgetPeriod,
  Category,
  EntityName,
  Recurrence,
  RecurrenceFrequency,
  Settings,
  Transaction,
} from '@saldo/core';
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { user } from './authSchema';

/**
 * D11, §8. The sync columns that every entity table keeps. `updatedAt` is an HLC, compared
 * as text. `seq` comes from the one global `sync_seq`: the pull pages over all tables with it.
 *
 * Property names equal the Zod field names of `entitySchemas`, so an entity becomes a row by a copy
 * (`storage/entityStore.ts`). Keep them equal when you add a field.
 */
const syncColumns = {
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  id: text('id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  seq: bigint('seq', { mode: 'number' }).notNull(),
};

/** One row for each user: its `id` is always `settings`. */
export const settings = pgTable(
  'settings',
  {
    ...syncColumns,
    periodKind: text('period_kind').$type<Settings['periodKind']>().notNull(),
    cycleStartDay: integer('cycle_start_day').notNull(),
    currency: text('currency').$type<Settings['currency']>().notNull(),
    language: text('language').$type<Settings['language']>().notNull(),
    theme: text('theme').$type<Settings['theme']>().notNull(),
    onboardingCompletedAt: timestamp('onboarding_completed_at', { withTimezone: true }),
    timeZone: text('time_zone'),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index('settings_user_seq').on(table.userId, table.seq),
  ],
);

export const accounts = pgTable(
  'accounts',
  {
    ...syncColumns,
    name: text('name').notNull(),
    type: text('type').$type<AccountType>().notNull(),
    institution: text('institution'),
    openingBalance: bigint('opening_balance', { mode: 'number' }).notNull(),
    includeInSpendable: boolean('include_in_spendable').notNull(),
    colorIndex: integer('color_index').notNull(),
    icon: text('icon').notNull(),
    creditCloseDay: integer('credit_close_day'),
    creditChargeDay: integer('credit_charge_day'),
    creditPaymentAccountId: text('credit_payment_account_id'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    sortOrder: integer('sort_order').notNull(),
    parentAccountId: text('parent_account_id'),
    goalTarget: bigint('goal_target', { mode: 'number' }),
    goalDeadline: date('goal_deadline', { mode: 'string' }),
    goalStartDate: date('goal_start_date', { mode: 'string' }),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index('accounts_user_seq').on(table.userId, table.seq),
  ],
);

export const categories = pgTable(
  'categories',
  {
    ...syncColumns,
    name: text('name').notNull(),
    direction: text('direction').$type<Category['direction']>().notNull(),
    parentId: text('parent_id'),
    icon: text('icon').notNull(),
    colorIndex: integer('color_index').notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    sortOrder: integer('sort_order').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index('categories_user_seq').on(table.userId, table.seq),
  ],
);

export const tags = pgTable(
  'tags',
  {
    ...syncColumns,
    name: text('name').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index('tags_user_seq').on(table.userId, table.seq),
  ],
);

export const transactions = pgTable(
  'transactions',
  {
    ...syncColumns,
    kind: text('kind').$type<Transaction['kind']>().notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    accountId: text('account_id').notNull(),
    toAccountId: text('to_account_id'),
    categoryId: text('category_id'),
    description: text('description').notNull(),
    note: text('note'),
    /** D11: an array column, not a bridge table, so LWW stays one upsert for each row. */
    tagIds: text('tag_ids').array().notNull(),
    excludeFromTotals: boolean('exclude_from_totals').notNull(),
    recurrenceId: text('recurrence_id'),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index('transactions_user_seq').on(table.userId, table.seq),
    index('transactions_user_date').on(table.userId, table.date),
  ],
);

export const recurrences = pgTable(
  'recurrences',
  {
    ...syncColumns,
    frequency: text('frequency').$type<RecurrenceFrequency>().notNull(),
    interval: integer('interval').notNull().default(1),
    startDate: date('start_date', { mode: 'string' }).notNull(),
    endDate: date('end_date', { mode: 'string' }),
    /** D11: core reads the template whole; the server never queries inside it. */
    template: jsonb('template').$type<Recurrence['template']>().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index('recurrences_user_seq').on(table.userId, table.seq),
  ],
);

export const budgets = pgTable(
  'budgets',
  {
    ...syncColumns,
    name: text('name').notNull(),
    categoryIds: text('category_ids').array().notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    period: text('period').$type<BudgetPeriod>().notNull(),
    alertThreshold: integer('alert_threshold'),
    rollover: boolean('rollover').notNull(),
    icon: text('icon').notNull(),
    sortOrder: integer('sort_order').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index('budgets_user_seq').on(table.userId, table.seq),
  ],
);

/** The bytes are in the attachment store (§10). `local_uri` and `blob_state` stay on the phone. */
export const attachments = pgTable(
  'attachments',
  {
    ...syncColumns,
    transactionId: text('transaction_id').notNull(),
    mimeType: text('mime_type').$type<Attachment['mimeType']>().notNull(),
    byteSize: integer('byte_size').notNull(),
    sha256: text('sha256').notNull(),
    width: integer('width'),
    height: integer('height'),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index('attachments_user_seq').on(table.userId, table.seq),
  ],
);

/** The table of each entity, keyed like `entitySchemas`. */
export const entityTables = {
  settings,
  account: accounts,
  category: categories,
  tag: tags,
  transaction: transactions,
  recurrence: recurrences,
  budget: budgets,
  attachment: attachments,
} as const satisfies Record<EntityName, unknown>;

export type EntityTable = (typeof entityTables)[EntityName];
```

- [ ] **Step 2: Export the tables from the schema**

In `apps/web/src/server/db/schema.ts`, add after the `oauthSchema` import:

```ts
import {
  accounts,
  attachments,
  budgets,
  categories,
  recurrences,
  settings,
  tags,
  transactions,
} from './entityTables';
```

Add the eight names to the `export { … }` list at the top of the file. In the `schema` object at the end, add after
`emailChanges,`:

```ts
  settings,
  accounts,
  categories,
  tags,
  transactions,
  recurrences,
  budgets,
  attachments,
```

Keep `syncRows` for now. Task 9 removes it.

- [ ] **Step 3: Generate the migration**

```bash
pnpm --filter web db:generate
```

Expected: a new file `apps/web/drizzle/0008_<name>.sql` with eight `CREATE TABLE`, eight foreign keys to `user` and
nine `CREATE INDEX`. It must not contain `DROP` or `ALTER TABLE "sync_rows"`. If it does, stop: the schema diff is wrong.

- [ ] **Step 4: Typecheck**

Run: `pnpm --filter web typecheck`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/server/db/entityTables.ts apps/web/src/server/db/schema.ts apps/web/drizzle
git commit -m "feat(web): one table for each synced entity"
```

---

### Task 3: One helper for `db.execute` rows

**Files:**
- Create: `apps/web/src/server/db/execute.ts`
- Modify: `apps/web/src/server/db/syncSequence.ts`

`nextSeq` already narrows the result of `db.execute`, because `pg` and PGlite answer different shapes. The store needs
the same narrowing for the paged changes. Move it into one function. The existing sync tests cover `nextSeq`.

- [ ] **Step 1: Write the helper**

`apps/web/src/server/db/execute.ts`:

```ts
/**
 * The rows of a `db.execute` result. `execute` is typed per driver: `pg` answers a `QueryResult`
 * with `rows`, PGlite its own shape with `rows` or a bare array. The caller says what one row is,
 * because raw SQL has no schema to infer it from.
 */
export function rowsOf<Row>(result: unknown): Row[] {
  if (typeof result === 'object' && result !== null && 'rows' in result) {
    const { rows } = result as { rows: unknown };
    if (Array.isArray(rows)) return rows as Row[];
  }
  if (Array.isArray(result)) return result as Row[];
  throw new Error('db.execute returned an unknown result shape');
}
```

- [ ] **Step 2: Use it in `nextSeq`**

Replace the body of `nextSeq` in `apps/web/src/server/db/syncSequence.ts` by:

```ts
export async function nextSeq(db: ServerDatabase): Promise<number> {
  const result: unknown = await db.execute(sql`select nextval('sync_seq') as seq`);
  const raw = rowsOf<{ seq?: string | number }>(result)[0]?.seq;
  if (raw === undefined) throw new Error('sync_seq returned no value');
  return typeof raw === 'number' ? raw : Number.parseInt(raw, 10);
}
```

Add `import { rowsOf } from './execute';`.

- [ ] **Step 3: Run the sync tests**

Run: `pnpm --filter web test -- src/server/sync`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/server/db/execute.ts apps/web/src/server/db/syncSequence.ts
git commit -m "refactor(web): one helper for the rows of db.execute"
```

---

### Task 4: The entity store

**Files:**
- Create: `apps/web/src/server/test/entities.ts`
- Create: `apps/web/src/server/storage/entityStore.test.ts`
- Create: `apps/web/src/server/storage/entityStore.ts`
- Modify: `apps/web/src/server/test/harness.ts`

- [ ] **Step 1: Truncate the new tables between tests**

In `apps/web/src/server/test/harness.ts`, in `reset`, change the start of the `truncate` list from
`truncate table sync_rows, deleted_blobs,` to:

```ts
        sql`truncate table sync_rows, settings, accounts, categories, tags, transactions, recurrences, budgets, attachments, deleted_blobs, data_epochs, invites, server_clock, server_settings, mcp_usage, oauth_access_token, oauth_refresh_token, oauth_consent, oauth_client_resource, oauth_client, oauth_client_assertion, passkey, session, account, verification, "user" cascade`,
```

- [ ] **Step 2: Write the fixtures**

`apps/web/src/server/test/entities.ts`:

```ts
import type {
  Account,
  Attachment,
  Budget,
  Category,
  EntityName,
  Recurrence,
  Settings,
  Tag,
  Transaction,
} from '@saldo/core';
import { nextSeq } from '../db/syncSequence';
import type { ServerDatabase } from '../db/types';
import { upsertRow } from '../storage/entityStore';

/** One valid row of each entity: the spesa of 14 November with two tags and a receipt. */
export const FIXTURE_HLC = '000000000000001-0000-dev';
const meta = { createdAt: '2026-11-14T17:40:00.000Z', updatedAt: FIXTURE_HLC, deletedAt: null };

export const settingsRow: Settings = {
  id: 'settings',
  ...meta,
  periodKind: 'month',
  cycleStartDay: 27,
  currency: 'EUR',
  language: 'it',
  theme: 'system',
  onboardingCompletedAt: '2026-11-01T08:00:00.000Z',
  timeZone: 'Europe/Rome',
};

export function accountRow(id = 'acc-conto'): Account {
  return {
    id,
    ...meta,
    name: 'Conto',
    type: 'checking',
    institution: null,
    openingBalance: 100000,
    includeInSpendable: true,
    colorIndex: 0,
    icon: 'landmark',
    creditCloseDay: null,
    creditChargeDay: null,
    creditPaymentAccountId: null,
    archivedAt: null,
    sortOrder: 0,
    parentAccountId: null,
    goalTarget: null,
    goalDeadline: null,
    goalStartDate: null,
  };
}

export function categoryRow(id = 'cat-spesa'): Category {
  return {
    id,
    ...meta,
    name: 'Spesa',
    direction: 'expense',
    parentId: null,
    icon: 'cart',
    colorIndex: 1,
    archivedAt: null,
    sortOrder: 0,
  };
}

export function tagRow(id: string, name = id): Tag {
  return { id, ...meta, name };
}

export function transactionRow(id = 'tx-1'): Transaction {
  return {
    id,
    ...meta,
    kind: 'expense',
    amount: 1250,
    date: '2026-11-14',
    accountId: 'acc-conto',
    toAccountId: null,
    categoryId: 'cat-spesa',
    description: 'Supermercato',
    note: null,
    tagIds: ['tag-casa', 'tag-sett'],
    excludeFromTotals: false,
    recurrenceId: null,
  };
}

export const recurrenceRow: Recurrence = {
  id: 'rec-1',
  ...meta,
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-11-01',
  endDate: null,
  template: {
    kind: 'expense',
    amount: 4500,
    accountId: 'acc-conto',
    toAccountId: null,
    categoryId: 'cat-spesa',
    description: 'Palestra',
    tagIds: [],
    excludeFromTotals: false,
  },
};

export const budgetRow: Budget = {
  id: 'bud-1',
  ...meta,
  name: 'Spesa',
  categoryIds: ['cat-spesa'],
  amount: 40000,
  period: 'month',
  alertThreshold: 90,
  rollover: false,
  icon: 'cart',
  sortOrder: 0,
};

export function attachmentRow(id = 'att-1', transactionId = 'tx-1'): Attachment {
  return {
    id,
    ...meta,
    transactionId,
    mimeType: 'image/jpeg',
    byteSize: 412803,
    sha256: '0123456789abcdef'.repeat(4),
    width: 1536,
    height: 2048,
  };
}

/** Every entity once, in the order a phone would create them. */
export const ONE_OF_EACH: { entity: EntityName; value: Record<string, unknown> & { id: string } }[] = [
  { entity: 'settings', value: settingsRow },
  { entity: 'account', value: accountRow() },
  { entity: 'category', value: categoryRow() },
  { entity: 'tag', value: tagRow('tag-casa', 'casa') },
  { entity: 'transaction', value: transactionRow() },
  { entity: 'recurrence', value: recurrenceRow },
  { entity: 'budget', value: budgetRow },
  { entity: 'attachment', value: attachmentRow() },
];

/**
 * Writes one row as a push would, without the push's checks: a test can store a row that does not
 * parse. The row's `updatedAt` and `deletedAt` come from `value`. Returns the row's `seq`.
 */
export async function seedEntity(
  db: ServerDatabase,
  userId: string,
  entity: EntityName,
  value: Record<string, unknown> & { id: string },
): Promise<number> {
  const seq = await nextSeq(db);
  await upsertRow(db, userId, entity, value, seq);
  return seq;
}
```

- [ ] **Step 3: Write the failing test**

`apps/web/src/server/storage/entityStore.test.ts`:

```ts
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { ONE_OF_EACH, seedEntity, tagRow, transactionRow } from '../test/entities';
import { createTestSession } from '../test/session';
import { countRows, deleteAllRows, loadRows, pagedChanges, upsertRow } from './entityStore';

let harness: TestDatabase;

beforeAll(async () => {
  harness = await createTestDatabase();
});

afterEach(async () => {
  await harness.reset();
});

afterAll(async () => {
  await harness.close();
});

describe('entityStore', () => {
  it('gives back every entity exactly as it was written', async () => {
    const { userId } = await createTestSession(harness.db);
    for (const { entity, value } of ONE_OF_EACH) await seedEntity(harness.db, userId, entity, value);

    for (const { entity, value } of ONE_OF_EACH) {
      const [row] = await loadRows(harness.db, userId, entity);
      expect(row?.data).toEqual(value);
    }
  });

  it('keeps the newer row when an older one arrives (LWW)', async () => {
    const { userId } = await createTestSession(harness.db);
    const newer = { ...tagRow('t1', 'nuovo'), updatedAt: '000000000000002-0000-dev' };
    const older = { ...tagRow('t1', 'vecchio'), updatedAt: '000000000000001-0000-dev' };

    expect(await upsertRow(harness.db, userId, 'tag', newer, 1)).toBe(true);
    expect(await upsertRow(harness.db, userId, 'tag', older, 2)).toBe(false);

    const [row] = await loadRows(harness.db, userId, 'tag');
    expect(row).toMatchObject({ seq: 1, data: { name: 'nuovo' } });
  });

  it('pages over every table in seq order', async () => {
    const { userId } = await createTestSession(harness.db);
    await upsertRow(harness.db, userId, 'tag', tagRow('t1'), 1);
    await upsertRow(harness.db, userId, 'transaction', transactionRow('tx-1'), 2);
    await upsertRow(harness.db, userId, 'tag', tagRow('t2'), 3);

    expect(await pagedChanges(harness.db, userId, 0, 2)).toEqual([
      { entity: 'tag', id: 't1', seq: 1 },
      { entity: 'transaction', id: 'tx-1', seq: 2 },
    ]);
    expect(await pagedChanges(harness.db, userId, 2, 10)).toEqual([{ entity: 'tag', id: 't2', seq: 3 }]);
  });

  it("deletes and counts one user's rows, and leaves the others", async () => {
    const ada = (await createTestSession(harness.db, 'Ada')).userId;
    const bob = (await createTestSession(harness.db, 'Bob')).userId;
    await seedEntity(harness.db, ada, 'tag', tagRow('t1'));
    await seedEntity(harness.db, bob, 'tag', tagRow('t2'));
    await seedEntity(harness.db, bob, 'transaction', transactionRow());

    expect(await countRows(harness.db)).toEqual(
      new Map([
        [ada, 1],
        [bob, 2],
      ]),
    );
    await harness.db.transaction((tx) => deleteAllRows(tx, bob));
    expect(await countRows(harness.db, bob)).toEqual(new Map());
    expect(await countRows(harness.db, ada)).toEqual(new Map([[ada, 1]]));
  });
});
```

- [ ] **Step 4: Run the test to see it fail**

Run: `pnpm --filter web test -- src/server/storage/entityStore.test.ts`
Expected: FAIL, `Cannot find module './entityStore'` (or the same error from `test/entities.ts`).

- [ ] **Step 5: Write the store**

`apps/web/src/server/storage/entityStore.ts`:

```ts
import type { EntityName } from '@saldo/core';
import { and, asc, eq, getTableColumns, inArray, isNull, type SQL, sql } from 'drizzle-orm';
import type { PgInsertValue, PgUpdateSetSource } from 'drizzle-orm/pg-core';
import { type EntityTable, entityTables } from '../db/entityTables';
import { rowsOf } from '../db/execute';
import type { ServerDatabase } from '../db/types';

/**
 * D11, §17.1.2: **the only module that reads or writes the entity tables.** Push, pull, the
 * projection and the write functions call it; none of them builds a query on an entity table.
 *
 * A row is an entity plus `userId` and `seq`: the Drizzle property names equal the Zod field names,
 * so the codec only converts the ISO timestamps to and from `Date`.
 */

export const ENTITY_NAMES = Object.keys(entityTables) as EntityName[];

/** Every `isoTimestamp` field of `entitySchemas`. A new one must be added here. */
const TIMESTAMP_FIELDS = ['createdAt', 'deletedAt', 'archivedAt', 'onboardingCompletedAt'] as const;

export interface StoredRow {
  id: string;
  updatedAt: string;
  deletedAt: Date | null;
  seq: number;
  /** The entity, as the push received it (decision 10: timestamps come back with milliseconds). */
  data: Record<string, unknown>;
}

export interface ChangeRef {
  entity: EntityName;
  id: string;
  seq: number;
}

/** An entity as the columns of its table. */
export function toColumns(value: Record<string, unknown>): Record<string, unknown> {
  const row: Record<string, unknown> = { ...value };
  for (const field of TIMESTAMP_FIELDS) {
    if (!(field in row)) continue;
    const at = row[field];
    row[field] = typeof at === 'string' ? new Date(at) : null;
  }
  return row;
}

/** The columns of a row as its entity. */
export function fromColumns(row: Record<string, unknown>): Record<string, unknown> {
  const { userId: _userId, seq: _seq, ...data } = row;
  for (const field of TIMESTAMP_FIELDS) {
    const at = data[field];
    if (at instanceof Date) data[field] = at.toISOString();
  }
  return data;
}

function toStored(row: Record<string, unknown>): StoredRow {
  const { id, updatedAt, deletedAt, seq } = row;
  if (typeof id !== 'string' || typeof updatedAt !== 'string' || typeof seq !== 'number') {
    throw new Error('an entity row without its sync columns');
  }
  return {
    id,
    updatedAt,
    deletedAt: deletedAt instanceof Date ? deletedAt : null,
    seq,
    data: fromColumns(row),
  };
}

function entityOf(name: string): EntityName {
  const entity = ENTITY_NAMES.find((candidate) => candidate === name);
  if (entity === undefined) throw new Error(`unknown entity ${name}`);
  return entity;
}

/**
 * §8.3, LWW: writes the row only if its HLC is greater than the stored one. `setWhere` makes two
 * concurrent pushes of the same row safe: whichever commits second wins only with a greater HLC.
 * Returns whether the row was written (`applied`) or not (`stale`).
 *
 * `value` must have passed `entitySchemas[entity]`; this function does not check it.
 */
export async function upsertRow(
  db: ServerDatabase,
  userId: string,
  entity: EntityName,
  value: Record<string, unknown>,
  seq: number,
): Promise<boolean> {
  const table: EntityTable = entityTables[entity];
  const set: Record<string, SQL> = {};
  for (const [key, column] of Object.entries(getTableColumns(table))) {
    if (key === 'userId' || key === 'id') continue;
    set[key] = sql.raw(`excluded."${column.name}"`);
  }
  // The table is a union of eight; Drizzle cannot type a row for a union, so the row and the set
  // are cast to the union's insert and update shapes. `value` was checked by Zod before this call.
  const applied = await db
    .insert(table)
    .values({ ...toColumns(value), userId, seq } as PgInsertValue<EntityTable>)
    .onConflictDoUpdate({
      target: [table.userId, table.id],
      set: set as PgUpdateSetSource<EntityTable>,
      setWhere: sql`${table.updatedAt} < excluded.updated_at`,
    })
    .returning({ id: table.id });
  return applied.length > 0;
}

/** The rows of one entity, tombstones included unless `live`. Ordered by id. */
export async function loadRows(
  db: ServerDatabase,
  userId: string,
  entity: EntityName,
  filter: { ids?: readonly string[]; live?: boolean } = {},
): Promise<StoredRow[]> {
  if (filter.ids !== undefined && filter.ids.length === 0) return [];
  const table: EntityTable = entityTables[entity];
  const conditions: SQL[] = [eq(table.userId, userId)];
  if (filter.ids !== undefined) conditions.push(inArray(table.id, [...filter.ids]));
  if (filter.live === true) conditions.push(isNull(table.deletedAt));
  const rows = (await db
    .select()
    .from(table)
    .where(and(...conditions))
    .orderBy(asc(table.id))) as Record<string, unknown>[];
  return rows.map(toStored);
}

/**
 * §17.1.3: locks one row `FOR UPDATE` until the transaction ends and returns its HLC, or `null`
 * when the row does not exist yet.
 */
export async function lockRow(
  tx: ServerDatabase,
  userId: string,
  entity: EntityName,
  id: string,
): Promise<string | null> {
  const table: EntityTable = entityTables[entity];
  const [row] = await tx
    .select({ updatedAt: table.updatedAt })
    .from(table)
    .where(and(eq(table.userId, userId), eq(table.id, id)))
    .for('update');
  return row?.updatedAt ?? null;
}

/**
 * §8.3: which rows come after `since`, over all tables, in `seq` order, at most `limit`. Only the
 * references: the pull loads the rows themselves with `loadRows`, one query for each entity.
 */
export async function pagedChanges(
  db: ServerDatabase,
  userId: string,
  since: number,
  limit: number,
): Promise<ChangeRef[]> {
  const branches = ENTITY_NAMES.map((entity) => {
    const table = entityTables[entity];
    return sql`select ${entity}::text as entity, ${table.id} as id, ${table.seq} as seq from ${table} where ${table.userId} = ${userId} and ${table.seq} > ${since}`;
  });
  const result: unknown = await db.execute(
    sql`select entity, id, seq from (${sql.join(branches, sql` union all `)}) as changes order by seq limit ${limit}`,
  );
  return rowsOf<{ entity: string; id: string; seq: string | number }>(result).map((row) => ({
    entity: entityOf(row.entity),
    id: row.id,
    seq: Number(row.seq),
  }));
}

/** §8.6: every synced row of the account, tombstones included. Call it inside a transaction. */
export async function deleteAllRows(tx: ServerDatabase, userId: string): Promise<void> {
  for (const entity of ENTITY_NAMES) {
    const table = entityTables[entity];
    await tx.delete(table).where(eq(table.userId, userId));
  }
}

/** How many synced rows each account holds, tombstones included; one account when `userId` is set. */
export async function countRows(db: ServerDatabase, userId?: string): Promise<Map<string, number>> {
  const branches = ENTITY_NAMES.map((entity) => {
    const table = entityTables[entity];
    return userId === undefined
      ? sql`select ${table.userId} as user_id from ${table}`
      : sql`select ${table.userId} as user_id from ${table} where ${table.userId} = ${userId}`;
  });
  const result: unknown = await db.execute(
    sql`select user_id, count(*)::int as n from (${sql.join(branches, sql` union all `)}) as rows group by user_id`,
  );
  return new Map(
    rowsOf<{ user_id: string; n: string | number }>(result).map((row) => [row.user_id, Number(row.n)]),
  );
}
```

If `tsc` rejects the casts in `upsertRow` with the Drizzle version you have, keep the same behaviour and follow the
Drizzle docs for the types. Note the change in this plan in the same commit (AGENTS.md).

- [ ] **Step 6: Run the test to see it pass**

Run: `pnpm --filter web test -- src/server/storage/entityStore.test.ts`
Expected: PASS, 4 tests.

- [ ] **Step 7: Typecheck and lint**

Run: `pnpm --filter web typecheck && pnpm lint`
Expected: no errors. Check the lint output for `lint/` lines (AGENTS.md «Reading the results»).

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/server/storage apps/web/src/server/test/entities.ts apps/web/src/server/test/harness.ts
git commit -m "feat(web): the entity store, the one module on the entity tables"
```

---

### Task 5: Push and pull on the entity tables

**Files:**
- Modify: `apps/web/src/server/sync/push.ts`, `apps/web/src/server/sync/pull.ts`
- Modify: `apps/web/src/server/sync/push.test.ts`, `apps/web/src/server/sync/pull.test.ts`

From this task until the end of Task 7, the server writes to the entity tables while some readers still read
`sync_rows`. Run only the tests that each step names. Run the whole suite at the end of Task 7.

- [ ] **Step 1: Write the failing pull test**

Replace `apps/web/src/server/sync/pull.test.ts` by:

```ts
import { SYNC_SCHEMA_VERSION } from '@saldo/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { ONE_OF_EACH, seedEntity, tagRow } from '../test/entities';
import { createTestSession } from '../test/session';
import { readPull } from './pull';
import { applyPush } from './push';

let harness: TestDatabase;

async function seedUser(name: string): Promise<string> {
  return (await createTestSession(harness.db, name)).userId;
}

beforeAll(async () => {
  harness = await createTestDatabase();
});

afterEach(async () => {
  await harness.reset();
});

afterAll(async () => {
  await harness.close();
});

describe('readPull', () => {
  it('pages, and says so', async () => {
    const userId = await seedUser('Ada');
    for (const n of [1, 2, 3, 4, 5]) await seedEntity(harness.db, userId, 'tag', tagRow(`tag-${n}`));

    const first = await readPull(harness.db, userId, { since: 0, limit: 2 });
    expect(first.changes.map((change) => change.id)).toEqual(['tag-1', 'tag-2']);
    expect(first.hasMore).toBe(true);

    const second = await readPull(harness.db, userId, { since: first.nextSince, limit: 2 });
    expect(second.changes.map((change) => change.id)).toEqual(['tag-3', 'tag-4']);
    expect(second.hasMore).toBe(true);

    const third = await readPull(harness.db, userId, { since: second.nextSince, limit: 2 });
    expect(third.changes.map((change) => change.id)).toEqual(['tag-5']);
    expect(third.hasMore).toBe(false);
  });

  it('gives back what a phone pushed, for every entity', async () => {
    const userId = await seedUser('Ada');
    const changes = ONE_OF_EACH.map(({ entity, value }) => ({
      entity,
      id: value.id,
      updatedAt: String(value.updatedAt),
      deletedAt: null,
      data: value,
    }));
    const results = await applyPush(
      harness.db,
      userId,
      { schemaVersion: SYNC_SCHEMA_VERSION, deviceId: 'dev', changes },
      new Date('2026-11-14T18:00:00.000Z'),
    );
    expect(results.map((result) => result.status)).toEqual(changes.map(() => 'applied'));

    const page = await readPull(harness.db, userId, { since: 0, limit: 100 });
    expect(page.changes.map(({ entity, id, data }) => ({ entity, id, data }))).toEqual(
      ONE_OF_EACH.map(({ entity, value }) => ({ entity, id: value.id, data: value })),
    );
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter web test -- src/server/sync/pull.test.ts`
Expected: FAIL. `readPull` still reads `sync_rows`, so the first test finds no rows.

- [ ] **Step 3: Rewrite the pull**

Replace the body of `apps/web/src/server/sync/pull.ts` (keep `PullPage`) by:

```ts
import type { EntityName, PullChange } from '@saldo/core';
import { MAX_CHANGES_PER_PULL } from '@saldo/core';
import type { ServerDatabase } from '../db/types';
import { loadRows, pagedChanges, type StoredRow } from '../storage/entityStore';

export interface PullPage {
  changes: PullChange[];
  nextSince: number;
  hasMore: boolean;
}

const key = (entity: EntityName, id: string) => `${entity}\u0000${id}`;

/**
 * §8.3. Ordered by `seq`, which is the only ordering a cursor can page over safely: HLCs are
 * assigned by devices and can arrive out of order, `seq` is assigned by the server as it applies.
 *
 * Two steps (D11): the page of references over all tables, then the rows of each entity in it. A
 * row that a push changed between the two steps comes back with its newer body and the older `seq`;
 * the phone gets it once more at its new `seq`, and LWW makes that harmless.
 *
 * One reference over the limit is fetched to answer `hasMore` without a second count query.
 */
export async function readPull(
  db: ServerDatabase,
  userId: string,
  options: { since: number; limit: number },
): Promise<PullPage> {
  const limit = Math.min(Math.max(1, options.limit), MAX_CHANGES_PER_PULL);
  const refs = await pagedChanges(db, userId, options.since, limit + 1);
  const page = refs.slice(0, limit);

  const idsByEntity = new Map<EntityName, string[]>();
  for (const ref of page) idsByEntity.set(ref.entity, [...(idsByEntity.get(ref.entity) ?? []), ref.id]);
  const rows = new Map<string, StoredRow>();
  for (const [entity, ids] of idsByEntity) {
    for (const row of await loadRows(db, userId, entity, { ids })) rows.set(key(entity, row.id), row);
  }

  const changes: PullChange[] = page.flatMap((ref) => {
    const row = rows.get(key(ref.entity, ref.id));
    if (row === undefined) return [];
    return [
      {
        entity: ref.entity,
        id: ref.id,
        updatedAt: row.updatedAt,
        deletedAt: row.deletedAt === null ? null : row.deletedAt.toISOString(),
        data: row.data,
        seq: ref.seq,
      },
    ];
  });
  return {
    changes,
    nextSince: page.at(-1)?.seq ?? options.since,
    hasMore: refs.length > limit,
  };
}
```

- [ ] **Step 4: Rewrite the push**

In `apps/web/src/server/sync/push.ts`:

1. Replace the imports by:

```ts
import {
  entitySchemas,
  isHlc,
  type PushRequest,
  type PushResult,
  parseHlc,
  type SyncChangeEnvelope,
  syncChangeSchema,
} from '@saldo/core';
import { nextSeq } from '../db/syncSequence';
import type { ServerDatabase } from '../db/types';
import { upsertRow } from '../storage/entityStore';
```

2. Replace the `for` loop of `applyPush` and its doc comment by:

```ts
/**
 * §8.3. One row at a time, each with its own verdict: `applied`, `stale` (the server already has a
 * newer row — the client will receive it on the next pull) or `invalid`.
 *
 * D11: the row is stored as Zod parsed it, in the entity's own table. A field the schema does not
 * know is dropped (plan 2026-11-19, decision 9).
 */
export async function applyPush(
  db: ServerDatabase,
  userId: string,
  request: PushRequest,
  now: Date,
): Promise<PushResult[]> {
  const results: PushResult[] = [];
  for (const change of request.changes) {
    const error = validate(change, now);
    if (error !== null) {
      results.push({ entity: change.entity, id: change.id, status: 'invalid', error });
      continue;
    }
    // `validate` passed, so the body parses; parse again for the value with Zod's defaults applied.
    const value: Record<string, unknown> = entitySchemas[change.entity].parse(change.data);
    const seq = await nextSeq(db);
    const applied = await upsertRow(db, userId, change.entity, value, seq);
    results.push({ entity: change.entity, id: change.id, status: applied ? 'applied' : 'stale' });
  }
  return results;
}
```

`validate` and `MAX_CLOCK_SKEW_MS` stay as they are.

- [ ] **Step 5: Read the push test through the store**

In `apps/web/src/server/sync/push.test.ts`:

1. Replace `import { and, eq } from 'drizzle-orm';` and `import { syncRows } from '../db/schema';` by
   `import { loadRows } from '../storage/entityStore';`.
2. In «overwrites an older row…», replace the `select … from(syncRows)` block and its `expect` by:

```ts
    const [row] = await loadRows(harness.db, userId, 'tag', { ids: ['tag-1'] });
    expect(row?.data).toMatchObject({ name: 'New' });
```

3. In «answers invalid for a body…», replace the last two lines by:

```ts
    const rows = await loadRows(harness.db, userId, 'tag');
    expect(rows.map((row) => row.id)).toEqual(['tag-2']);
```

4. In «stores a tombstone as a row…», replace the last two lines by:

```ts
    const [row] = await loadRows(harness.db, userId, 'tag');
    expect(row?.deletedAt).not.toBeNull();
```

- [ ] **Step 6: Run the sync tests**

Run: `pnpm --filter web test -- src/server/sync/push.test.ts src/server/sync/pull.test.ts src/server/storage`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/server/sync/push.ts apps/web/src/server/sync/pull.ts apps/web/src/server/sync/push.test.ts apps/web/src/server/sync/pull.test.ts
git commit -m "feat(web): push and pull on the entity tables"
```

---

### Task 6: The projection on the entity tables

**Files:**
- Modify: `apps/web/src/server/userData/read.ts`, `row.ts`, `attachment.ts`
- Modify: `apps/web/src/server/userData/read.test.ts`

- [ ] **Step 1: Seed the projection test through the store**

In `apps/web/src/server/userData/read.test.ts`:

1. Replace `import { syncRows } from '../db/schema';` by `import { seedEntity } from '../test/entities';`, and delete
   `let seq = 0;`.
2. Replace the `seedRow` function by:

```ts
async function seedRow(userId: string, entity: EntityName, data: Record<string, unknown> & { id: string }) {
  await seedEntity(harness.db, userId, entity, data);
}
```

   Add `import type { EntityName } from '@saldo/core';`.
3. Replace the first test by the version below. A row of an unknown entity can no longer exist, because each entity
   has its own table. A tag with an empty name still fits its column and still fails Zod.

```ts
  it('skips a row it cannot read and keeps the rest of the page', async () => {
    const { userId } = await createTestSession(harness.db, 'Ada');
    await seedRow(userId, 'tag', tag('tag-ok', 'Buono'));
    await seedRow(userId, 'tag', tag('tag-bad', ''));

    const data = await readUserData(harness.db, userId);
    expect(data.tags.map((row) => row.id)).toEqual(['tag-ok']);
  });
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter web test -- src/server/userData/read.test.ts`
Expected: FAIL. `readUserData` still reads `sync_rows` and finds no tags.

- [ ] **Step 3: Rewrite `readUserData`**

Replace the imports and the function in `apps/web/src/server/userData/read.ts` by:

```ts
import {
  emptyUserData,
  entitySchemas,
  readSettings,
  USER_DATA_COLLECTIONS,
  type UserData,
} from '@saldo/core';
import type { ServerDatabase } from '../db/types';
import { log, shortId } from '../log';
import { ENTITY_NAMES, loadRows } from '../storage/entityStore';

/**
 * The projection (§17.1.2): a user's live rows from the entity tables, each parsed with its entity
 * schema, as one typed `UserData`. **The only way server code reads a row's contents**, with
 * `loadRow` and `loadAttachment`; push and pull move rows without looking inside.
 *
 * A row that fails its schema is skipped and logged, never fatal: push already refuses such rows,
 * so a stored one fails only when the schema changed under it (a server rolled back, a rule
 * tightened, a hand edit). `settings` is the exception, read with defaults by `readSettings`,
 * because skipping it would send the user to onboarding over their real settings.
 *
 * Loads everything, every time, as the phone does from SQLite. A known limit, not an oversight; see
 * §17.1.2 for what to do when it starts to show.
 */
export async function readUserData(db: ServerDatabase, userId: string): Promise<UserData> {
  const data = emptyUserData();
  let skipped = 0;
  for (const entity of ENTITY_NAMES) {
    for (const row of await loadRows(db, userId, entity, { live: true })) {
      if (entity === 'settings') {
        data.settings = readSettings(row.data);
        continue;
      }
      const parsed = entitySchemas[entity].safeParse(row.data);
      if (!parsed.success) {
        skipped += 1;
        log('userData', 'skipped a row that does not parse', {
          user: shortId(userId),
          entity,
          id: shortId(row.id),
          issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
        });
        continue;
      }
      // `entitySchemas[entity]` and `USER_DATA_COLLECTIONS[entity]` are keyed by the same entity,
      // but TypeScript cannot correlate the two lookups through a union.
      (data[USER_DATA_COLLECTIONS[entity]] as unknown[]).push(parsed.data);
    }
  }
  if (skipped > 0)
    log('userData', `loaded with ${skipped} rows skipped`, { user: shortId(userId) });
  return data;
}
```

- [ ] **Step 4: Rewrite `loadRow`**

Replace the imports and the body of `loadRow` in `apps/web/src/server/userData/row.ts`:

```ts
import { type EntityName, entitySchemas } from '@saldo/core';
import type { z } from 'zod';
import type { ServerDatabase } from '../db/types';
import { loadRows } from '../storage/entityStore';
```

```ts
export async function loadRow<E extends EntityName>(
  db: ServerDatabase,
  userId: string,
  entity: E,
  id: string,
): Promise<RowLookup<E>> {
  const [row] = await loadRows(db, userId, entity, { ids: [id] });
  if (row === undefined) return { status: 'missing' };
  const parsed = entitySchemas[entity].safeParse(row.data);
  if (!parsed.success) return { status: 'invalid' };
  return {
    status: 'found',
    row: parsed.data as z.infer<(typeof entitySchemas)[E]>,
    deleted: row.deletedAt !== null,
  };
}
```

Keep `RowLookup` and the doc comment.

- [ ] **Step 5: Rewrite `loadAttachment`**

Replace the imports and the body of `loadAttachment` in `apps/web/src/server/userData/attachment.ts`:

```ts
import { type Attachment, attachmentSchema } from '@saldo/core';
import type { ServerDatabase } from '../db/types';
import { loadRows } from '../storage/entityStore';
```

```ts
export async function loadAttachment(
  db: ServerDatabase,
  userId: string,
  id: string,
): Promise<AttachmentLookup> {
  const [row] = await loadRows(db, userId, 'attachment', { ids: [id], live: true });
  if (row === undefined) return { status: 'missing' };
  const parsed = attachmentSchema.safeParse(row.data);
  return parsed.success ? { status: 'found', attachment: parsed.data } : { status: 'invalid' };
}
```

- [ ] **Step 6: Run the projection test**

Run: `pnpm --filter web test -- src/server/userData`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/server/userData
git commit -m "feat(web): the projection reads the entity tables"
```

---

### Task 7: Writes, deletion, admin and mail on the entity tables

**Files:**
- Modify: `apps/web/src/server/write/writeChanges.ts`, `apps/web/src/server/sync/epoch.ts`
- Modify: `apps/web/src/server/admin/accounts.ts`, `apps/web/src/server/auth/admin.ts`,
  `apps/web/src/server/auth/mailCallbacks.ts`
- Modify (tests): `src/server/write/writeChanges.test.ts`, `src/server/sync/epoch.test.ts`,
  `src/server/admin/accounts.test.ts`, `src/server/auth/admin.test.ts`, `src/server/search/search.test.ts`,
  `app/api/attachments/attachments.test.ts`, `app/api/export/export.test.ts` (all under `apps/web/`)

The existing tests already cover these paths. The work is to change their seeds from `sync_rows` to `seedEntity`.

- [ ] **Step 1: Lock with the store in `stampAndApply`**

In `apps/web/src/server/write/writeChanges.ts`, replace the `select … from(syncRows) … .for('update')` block inside
the `for (const write of writes)` loop by:

```ts
    const current = await lockRow(tx, userId, write.entity, write.id);
```

Delete the line `const current = row?.updatedAt ?? null;` that followed it. Replace `import { and, eq } from
'drizzle-orm';` and `import { syncRows } from '../db/schema';` by `import { lockRow } from '../storage/entityStore';`.

- [ ] **Step 2: Delete account data from every table**

In `apps/web/src/server/sync/epoch.ts`:

1. Replace `import { dataEpochs, syncRows } from '../db/schema';` by `import { dataEpochs } from '../db/schema';` and
   add `import { deleteAllRows } from '../storage/entityStore';`.
2. In `deleteAccountData`, replace the `insert into deleted_blobs` statement and the `tx.delete(syncRows)` line by:

```ts
    await tx.execute(sql`
      insert into deleted_blobs (user_id, attachment_id, tombstoned_at)
      select user_id, id, ${due.toISOString()}::timestamptz
      from attachments
      where user_id = ${userId}
      on conflict (user_id, attachment_id) do update set tombstoned_at = excluded.tombstoned_at
    `);
    await deleteAllRows(tx, userId);
```

- [ ] **Step 3: Read attachment ids from `attachments`**

In `apps/web/src/server/admin/accounts.ts`, in `attachmentIds`, replace the `live` query by:

```ts
  const live = await db
    .select({ id: attachments.id })
    .from(attachments)
    .where(eq(attachments.userId, userId));
```

Change the import to `import { attachments, deletedBlobs } from '../db/schema';`. Remove `and` from the
`drizzle-orm` import if nothing else uses it.

- [ ] **Step 4: Count rows with the store**

In `apps/web/src/server/auth/admin.ts`:

1. In `accountDetail`, replace the `const [rows] = await db.select({ n: … }).from(syncRows)…;` statement by:

```ts
  const rows = (await countRows(db, userId)).get(userId) ?? 0;
```

   and replace `syncedRows: rows?.n ?? 0,` by `syncedRows: rows,`.
2. In `accountDetails`, replace the `db.select({ userId: syncRows.userId, … }).from(syncRows).groupBy(…)` element of
   `Promise.all` by `countRows(db),`, and replace
   `const syncedRows = new Map(synced.map((row) => [row.userId, row.n]));` by `const syncedRows = synced;`.
3. Remove `syncRows` from the schema import and add `import { countRows } from '../storage/entityStore';`.

- [ ] **Step 5: Read the language from the settings table**

In `apps/web/src/server/auth/mailCallbacks.ts`, in `messageFor`, replace the `const [settings] = …` query and the
`language` line by:

```ts
  const [settings] = await loadRows(db, userId, 'settings', { live: true });
  const language = settings === undefined ? 'system' : readSettings(settings.data).language;
```

Remove `syncRows` from the schema import, remove unused `drizzle-orm` imports, and add
`import { loadRows } from '../storage/entityStore';`.

- [ ] **Step 6: Change the test seeds**

Make these changes. Each one replaces an insert into `sync_rows` by `seedEntity` from `src/server/test/entities.ts`.
Remove the `syncRows` import and any `seq` counter that only the old seed used.

1. `src/server/write/writeChanges.test.ts`, «wins over a row a phone stamped an hour ahead»: replace the
   `insert(syncRows)` block by:

```ts
    await seedEntity(harness.db, userId, 'tag', { ...tagRow('t1', 'vecchio'), updatedAt: ahead });
```

2. `src/server/sync/epoch.test.ts`: replace the body of `insertRow` by:

```ts
  const value = entity === 'attachment' ? attachmentRow(id) : tagRow(id);
  await seedEntity(harness.db, owner, entity === 'attachment' ? 'attachment' : 'tag', value);
```

   If a test in this file asserts on `sync_rows` directly, assert with `loadRows(harness.db, owner, entity)` instead.

3. `src/server/admin/accounts.test.ts`: delete the `row` helper. Add:

```ts
const seedTag = (userId: string, id: string) => seedEntity(harness.db, userId, 'tag', tagRow(id));
const seedAttachment = (userId: string, id: string) =>
  seedEntity(harness.db, userId, 'attachment', attachmentRow(id));
```

   Replace each `insert(syncRows).values(row(u, 'tag', id, n))` by `await seedTag(u, id)`, and each
   `row(u, 'attachment', id, n)` by `await seedAttachment(u, id)` (one call for each element of a `values([…])`).
   Replace `harness.db.select().from(syncRows)` by `harness.db.select().from(tags)` and import `tags` from
   `'../db/schema'`.

4. `src/server/auth/admin.test.ts`: replace the `for` loop that inserts into `syncRows` by:

```ts
    for (const [index, userId] of [ada, bob, bob].entries()) {
      await seedEntity(harness.db, userId, 'tag', tagRow(`t${index}`));
    }
```

5. `src/server/search/search.test.ts`: replace the body of `seed` by
   `await seedEntity(harness.db, userId, entity as EntityName, row);`, change `row: { id: string }` to
   `row: Record<string, unknown> & { id: string }`, and import `type EntityName` from `@saldo/core`.

6. `app/api/export/export.test.ts`: replace the body of `seedRow` by:

```ts
  await seedEntity(harness.db, userId, entity as EntityName, {
    ...data,
    deletedAt: deletedAt === null ? null : deletedAt.toISOString(),
  });
```

   Change `data: { id: string }` to `data: Record<string, unknown> & { id: string }`. Import `seedEntity` from
   `'../../../src/server/test/entities'` and `type EntityName` from `@saldo/core`.

7. `app/api/attachments/attachments.test.ts`: replace the body of `seedRow` by:

```ts
  await seedEntity(harness.db, userId, 'attachment', {
    ...attachmentRow(id, 'tx-1'),
    deletedAt: deletedAt === null ? null : deletedAt.toISOString(),
    byteSize: BYTES.byteLength,
    sha256: SHA256,
    width: 100,
    height: 100,
    ...overrides,
  });
```

   Import `attachmentRow` and `seedEntity` from `'../../../src/server/test/entities'`.

- [ ] **Step 7: Make sure that only the migration code names `sync_rows`**

Run: `git grep -nE "syncRows|sync_rows" apps/web/src apps/web/app`
Expected: only `src/server/db/schema.ts` (the table definition) and `src/server/test/harness.ts` (the truncate list).

- [ ] **Step 8: Run the whole web suite**

Run: `rtk proxy pnpm --filter web test`
Expected: PASS, with no failed test. Read the output, not the exit code.

- [ ] **Step 9: Typecheck and lint**

Run: `pnpm typecheck && rtk proxy pnpm lint`
Expected: no errors and no `lint/` lines.

- [ ] **Step 10: Commit**

```bash
git add apps/web
git commit -m "feat(web): writes, deletion, admin and mail on the entity tables"
```

---

### Task 8: Copy the rows of `sync_rows`

**Files:**
- Create: `apps/web/drizzle/0009_copy_sync_rows.sql` (with `db:generate --custom`)
- Create: `apps/web/src/server/db/copySyncRows.test.ts`

The test applies the migrations up to `0007`, fills `sync_rows` as the previous release did, then applies the rest.

- [ ] **Step 1: Write the failing test**

`apps/web/src/server/db/copySyncRows.test.ts`:

```ts
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterAll, describe, expect, it } from 'vitest';
import { ONE_OF_EACH, settingsRow, tagRow } from '../test/entities';
import { createTestSession } from '../test/session';
import { loadRows } from '../storage/entityStore';
import { readUserData } from '../userData/read';
import { schema } from './schema';
import type { ServerDatabase } from './types';

const migrationsFolder = new URL('../../../drizzle', import.meta.url).pathname;
/** The last migration of the release that stored everything in `sync_rows`. */
const LAST_SYNC_ROWS_MIGRATION = '0007_bizarre_impossible_man';

const dirs: string[] = [];

afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true });
});

/** A copy of the migrations folder that stops at `tag`. */
async function migrationsUpTo(tag: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'saldo-migrations-'));
  dirs.push(dir);
  const journal = JSON.parse(
    await readFile(join(migrationsFolder, 'meta/_journal.json'), 'utf8'),
  ) as { entries: { tag: string }[] };
  const last = journal.entries.findIndex((entry) => entry.tag === tag);
  if (last < 0) throw new Error(`no migration ${tag}`);
  const entries = journal.entries.slice(0, last + 1);
  await mkdir(join(dir, 'meta'));
  await writeFile(join(dir, 'meta/_journal.json'), JSON.stringify({ ...journal, entries }));
  for (const entry of entries) {
    await copyFile(join(migrationsFolder, `${entry.tag}.sql`), join(dir, `${entry.tag}.sql`));
  }
  return dir;
}

async function insertSyncRow(
  db: ServerDatabase,
  userId: string,
  entity: string,
  data: Record<string, unknown> & { id: string; updatedAt: string },
  seq: number,
  deletedAt: string | null = null,
): Promise<void> {
  await db.execute(sql`
    insert into sync_rows (user_id, entity, id, updated_at, deleted_at, data, seq)
    values (${userId}, ${entity}, ${data.id}, ${data.updatedAt}, ${deletedAt}::timestamptz,
            ${JSON.stringify(data)}::jsonb, ${seq})
  `);
}

describe('migration of sync_rows to the entity tables', () => {
  it('moves every row of a database that the previous release filled', async () => {
    const client = new PGlite();
    const db: ServerDatabase = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: await migrationsUpTo(LAST_SYNC_ROWS_MIGRATION) });

    const { userId } = await createTestSession(db, 'Ada');
    // A settings row from before `timeZone` existed: the copy must not need the field.
    const { timeZone: _timeZone, ...oldSettings } = settingsRow;
    await insertSyncRow(db, userId, 'settings', oldSettings, 1);
    // account 2, category 3, tag 4, transaction 5, recurrence 6, budget 7, attachment 8.
    let seq = 1;
    for (const { entity, value } of ONE_OF_EACH) {
      if (entity === 'settings') continue;
      seq += 1;
      await insertSyncRow(db, userId, entity, { ...value, updatedAt: String(value.updatedAt) }, seq);
    }
    const gone = '2026-11-15T09:00:00.000Z';
    await insertSyncRow(db, userId, 'tag', { ...tagRow('tag-gone'), deletedAt: gone }, 99, gone);

    await migrate(db, { migrationsFolder });

    const data = await readUserData(db, userId);
    expect(data.settings).toEqual({ ...settingsRow, timeZone: null });
    expect(data.accounts).toEqual([ONE_OF_EACH[1]?.value]);
    expect(data.transactions).toEqual([ONE_OF_EACH[4]?.value]);
    expect(data.recurrences).toEqual([ONE_OF_EACH[5]?.value]);
    expect(data.budgets).toEqual([ONE_OF_EACH[6]?.value]);
    expect(data.attachments).toEqual([ONE_OF_EACH[7]?.value]);
    const tagsWithTombstones = await loadRows(db, userId, 'tag');
    expect(tagsWithTombstones.map((row) => [row.id, row.seq, row.deletedAt?.toISOString() ?? null])).toEqual([
      ['tag-casa', 4, null],
      ['tag-gone', 99, gone],
    ]);
    const [left] = rowsOf<{ n: number }>(
      await db.execute(
        sql`select count(*)::int as n from information_schema.tables where table_name = 'sync_rows'`,
      ),
    );
    expect(left?.n).toBe(0);

    await client.close();
  });
});
```

Add `import { rowsOf } from './execute';` to the imports. `timeZone` comes back as `null`, not missing: the column is
nullable, and `readSettings` keeps the `null`.

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter web test -- src/server/db/copySyncRows.test.ts`
Expected: FAIL. `readUserData` finds no rows: the tables exist (0008) but nothing copies into them.

- [ ] **Step 3: Generate the custom migration**

```bash
cd apps/web && pnpm exec drizzle-kit generate --custom --name=copy_sync_rows
```

Expected: an empty file `apps/web/drizzle/0009_copy_sync_rows.sql` and a journal entry.

- [ ] **Step 4: Write the copy**

Put this in `apps/web/drizzle/0009_copy_sync_rows.sql`:

```sql
-- D11, changed 2026-11-19: every row of sync_rows moves to the table of its entity.
-- Every push validated these rows with entitySchemas, so the casts hold. A failed cast means a hand
-- edit: find the row with the query in the plan (Task 8, Step 7) and fix or delete it.
INSERT INTO "settings" ("user_id","id","created_at","updated_at","deleted_at","seq","period_kind","cycle_start_day","currency","language","theme","onboarding_completed_at","time_zone")
SELECT "user_id","id",("data"->>'createdAt')::timestamptz,"updated_at","deleted_at","seq",
  COALESCE("data"->>'periodKind','month'),COALESCE(("data"->>'cycleStartDay')::integer,27),
  COALESCE("data"->>'currency','EUR'),COALESCE("data"->>'language','system'),COALESCE("data"->>'theme','system'),
  ("data"->>'onboardingCompletedAt')::timestamptz,"data"->>'timeZone'
FROM "sync_rows" WHERE "entity" = 'settings';
--> statement-breakpoint
INSERT INTO "accounts" ("user_id","id","created_at","updated_at","deleted_at","seq","name","type","institution","opening_balance","include_in_spendable","color_index","icon","credit_close_day","credit_charge_day","credit_payment_account_id","archived_at","sort_order","parent_account_id","goal_target","goal_deadline","goal_start_date")
SELECT "user_id","id",("data"->>'createdAt')::timestamptz,"updated_at","deleted_at","seq",
  "data"->>'name',"data"->>'type',"data"->>'institution',("data"->>'openingBalance')::bigint,
  ("data"->>'includeInSpendable')::boolean,("data"->>'colorIndex')::integer,"data"->>'icon',
  ("data"->>'creditCloseDay')::integer,("data"->>'creditChargeDay')::integer,"data"->>'creditPaymentAccountId',
  ("data"->>'archivedAt')::timestamptz,("data"->>'sortOrder')::integer,"data"->>'parentAccountId',
  ("data"->>'goalTarget')::bigint,("data"->>'goalDeadline')::date,("data"->>'goalStartDate')::date
FROM "sync_rows" WHERE "entity" = 'account';
--> statement-breakpoint
INSERT INTO "categories" ("user_id","id","created_at","updated_at","deleted_at","seq","name","direction","parent_id","icon","color_index","archived_at","sort_order")
SELECT "user_id","id",("data"->>'createdAt')::timestamptz,"updated_at","deleted_at","seq",
  "data"->>'name',"data"->>'direction',"data"->>'parentId',"data"->>'icon',("data"->>'colorIndex')::integer,
  ("data"->>'archivedAt')::timestamptz,("data"->>'sortOrder')::integer
FROM "sync_rows" WHERE "entity" = 'category';
--> statement-breakpoint
INSERT INTO "tags" ("user_id","id","created_at","updated_at","deleted_at","seq","name")
SELECT "user_id","id",("data"->>'createdAt')::timestamptz,"updated_at","deleted_at","seq","data"->>'name'
FROM "sync_rows" WHERE "entity" = 'tag';
--> statement-breakpoint
INSERT INTO "transactions" ("user_id","id","created_at","updated_at","deleted_at","seq","kind","amount","date","account_id","to_account_id","category_id","description","note","tag_ids","exclude_from_totals","recurrence_id")
SELECT "user_id","id",("data"->>'createdAt')::timestamptz,"updated_at","deleted_at","seq",
  "data"->>'kind',("data"->>'amount')::bigint,("data"->>'date')::date,"data"->>'accountId',"data"->>'toAccountId',
  "data"->>'categoryId',"data"->>'description',"data"->>'note',
  ARRAY(SELECT jsonb_array_elements_text("data"->'tagIds')),
  ("data"->>'excludeFromTotals')::boolean,"data"->>'recurrenceId'
FROM "sync_rows" WHERE "entity" = 'transaction';
--> statement-breakpoint
INSERT INTO "recurrences" ("user_id","id","created_at","updated_at","deleted_at","seq","frequency","interval","start_date","end_date","template")
SELECT "user_id","id",("data"->>'createdAt')::timestamptz,"updated_at","deleted_at","seq",
  "data"->>'frequency',COALESCE(("data"->>'interval')::integer,1),("data"->>'startDate')::date,
  ("data"->>'endDate')::date,"data"->'template'
FROM "sync_rows" WHERE "entity" = 'recurrence';
--> statement-breakpoint
INSERT INTO "budgets" ("user_id","id","created_at","updated_at","deleted_at","seq","name","category_ids","amount","period","alert_threshold","rollover","icon","sort_order")
SELECT "user_id","id",("data"->>'createdAt')::timestamptz,"updated_at","deleted_at","seq",
  "data"->>'name',ARRAY(SELECT jsonb_array_elements_text("data"->'categoryIds')),("data"->>'amount')::bigint,
  "data"->>'period',("data"->>'alertThreshold')::integer,("data"->>'rollover')::boolean,"data"->>'icon',
  ("data"->>'sortOrder')::integer
FROM "sync_rows" WHERE "entity" = 'budget';
--> statement-breakpoint
INSERT INTO "attachments" ("user_id","id","created_at","updated_at","deleted_at","seq","transaction_id","mime_type","byte_size","sha256","width","height")
SELECT "user_id","id",("data"->>'createdAt')::timestamptz,"updated_at","deleted_at","seq",
  "data"->>'transactionId',"data"->>'mimeType',("data"->>'byteSize')::integer,"data"->>'sha256',
  ("data"->>'width')::integer,("data"->>'height')::integer
FROM "sync_rows" WHERE "entity" = 'attachment';
```

The `settings` copy uses the defaults of `readSettings` (§17.1.2) for a missing field, so an old settings row never
blocks the migration.

- [ ] **Step 5: Run the test**

Run: `pnpm --filter web test -- src/server/db/copySyncRows.test.ts`
Expected: FAIL only on the last assertion (`sync_rows` still exists). Every data assertion passes. Task 9 makes the
last one pass.

- [ ] **Step 6: Commit**

```bash
git add apps/web/drizzle apps/web/src/server/db/copySyncRows.test.ts
git commit -m "feat(web): copy sync_rows into the entity tables"
```

- [ ] **Step 7: Keep the query that finds a bad row**

Nothing to run now. If the copy fails on a real database (the maintainer's dev instance in Task 10), find the row
with this query:

```sql
-- Rows whose required field is missing, for one entity (change the entity and the field):
SELECT user_id, id, data FROM sync_rows WHERE entity = 'transaction' AND data->>'amount' IS NULL;
```

---

### Task 9: Drop `sync_rows`

**Files:**
- Modify: `apps/web/src/server/db/schema.ts`, `apps/web/src/server/test/harness.ts`
- Create (generated): `apps/web/drizzle/0010_*.sql`

- [ ] **Step 1: Remove the table from the schema**

In `apps/web/src/server/db/schema.ts`, delete the `syncRows` table, remove `syncRows` from the `schema` object, and
remove `jsonb` and `bigint` from the `drizzle-orm/pg-core` import if nothing else uses them.

In `apps/web/src/server/test/harness.ts`, remove `sync_rows, ` from the truncate list.

- [ ] **Step 2: Generate the drop**

```bash
pnpm --filter web db:generate
```

Expected: `apps/web/drizzle/0010_<name>.sql` with `DROP TABLE "sync_rows" CASCADE;` and nothing else. The sequence
`sync_seq` must stay: it was created by hand in `0000` and is not in the Drizzle schema. If the file drops `sync_seq`,
delete that line.

- [ ] **Step 3: Run the migration test**

Run: `pnpm --filter web test -- src/server/db/copySyncRows.test.ts`
Expected: PASS.

- [ ] **Step 4: Make sure that no code names `sync_rows`**

Run: `git grep -nE "syncRows|sync_rows" apps/web/src apps/web/app`
Expected: only `src/server/db/copySyncRows.test.ts` (it fills the old table on purpose).

- [ ] **Step 5: Commit**

```bash
git add apps/web/drizzle apps/web/src/server/db/schema.ts apps/web/src/server/test/harness.ts
git commit -m "feat(web): drop sync_rows"
```

---

### Task 10: Verify

- [ ] **Step 1: Run the gates unfiltered**

```bash
rtk proxy pnpm lint
rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: no `lint/` lines and no `× Some errors were emitted`; no type errors; every test passes. Read the output,
not the exit code (AGENTS.md).

- [ ] **Step 2: Migrate the development database**

Before you migrate, back up the development database:

```bash
pg_dump "$DATABASE_URL" > /tmp/saldo-before-entity-tables.sql
psql "$DATABASE_URL" -c "select entity, count(*) from sync_rows group by entity order by entity"
pnpm --filter web db:migrate
```

Then compare the counts:

```bash
psql "$DATABASE_URL" -c "select 'settings', count(*) from settings union all select 'account', count(*) from accounts union all select 'category', count(*) from categories union all select 'tag', count(*) from tags union all select 'transaction', count(*) from transactions union all select 'recurrence', count(*) from recurrences union all select 'budget', count(*) from budgets union all select 'attachment', count(*) from attachments"
```

Expected: the same count for each entity as before.

- [ ] **Step 3: Open the web app**

Run `pnpm --filter web dev`. Sign in. Open Home, Transazioni, Statistiche, Conti and Profilo. Expected: the same
figures as before the migration. Add a transaction with two tags. Expected: it shows with both tags.

- [ ] **Step 4: Sync a phone**

Start the mobile app on the simulator against the dev server. Pull to refresh. Expected: no error, and the transaction
from Step 3 shows on the phone with both tags. Add a transaction on the phone. Expected: it shows on the web after a
reload.

- [ ] **Step 5: Review**

Use **requesting-code-review** on the branch. Check in particular:
- every read of an entity table goes through `storage/entityStore.ts` (except `attachmentIds` and the migration test);
- `TIMESTAMP_FIELDS` lists every `isoTimestamp` field of `entitySchemas`;
- the Drizzle property names equal the Zod field names (the round-trip tests fail if they do not).

- [ ] **Step 6: Tick the plans README**

In `docs/superpowers/plans/README.md`, change `### Server entity tables 🚧 planned` to
`### Server entity tables ✅ done`. Commit:

```bash
git add docs/superpowers/plans/README.md docs/superpowers/plans/2026-11-19-server-entity-tables.md
git commit -m "docs: the server entity tables are done"
```

- [ ] **Step 7: Merge**

Use **finishing-a-development-branch**.

---

## Adding a field to an entity, after this plan

This is the new cost of D11. Write it in the PR that adds the field:

1. Add the field to the Zod schema in `packages/core/src/entities.ts`.
2. Add the column to `apps/mobile/src/db/schema.ts` and generate the mobile migration.
3. Add the column to `apps/web/src/server/db/entityTables.ts`, with the **same property name** as the Zod field.
   Generate the server migration (`pnpm --filter web db:generate`).
4. If the field is an ISO timestamp, add it to `TIMESTAMP_FIELDS` in `storage/entityStore.ts`.
5. Add the field to the fixture in `apps/web/src/server/test/entities.ts`. The round-trip tests then cover it.
