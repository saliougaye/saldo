// apps/web/src/features/accounts/accountsSections.ts
import {
  ACCOUNT_TREND_MONTHS,
  ACCOUNT_TYPES,
  type AccountFormValues,
  type AccountsOverview,
  type AccountType,
  type ArchiveList,
  accountBalances,
  accountDetailView,
  accountFormBalance,
  accountFormFrom,
  accountsOverview,
  applyGoalPreset,
  archiveList,
  bankBalanceSeries,
  type ClosedGoalOutcome,
  type CreditSettlementDraft,
  canArchiveAccount,
  emergencyFundTarget,
  emptyAccountForm,
  type FormAccountRef,
  type GoalFormValues,
  type GoalPreset,
  type GoalProgress,
  type GoalView,
  getCurrency,
  goalFormFrom,
  goalPace,
  goalPresetOf,
  goalPresets,
  goalTone,
  isPocket,
  type LedgerTx,
  type LocalDate,
  type MinorDigits,
  monthEndDates,
  newestFirst,
  newGoalForm,
  type PeriodDef,
  parseLocalDate,
  pocketParentCandidates,
  transactionRow,
  type UserData,
} from '@saldo/core';
import {
  deadlineLabel,
  formatDayMonth,
  formatDayMonthYear,
  formatLongDate,
  formatMoney,
  formatMoneyParts,
  formatMonthYear,
  formatPeriodRange,
  type GoalTextDeps,
  goalLabel,
  goalSentence,
  goalStatus,
  plural,
  richText,
} from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { env } from '../../server/env';
import type { FinanceScope } from '../../server/trpc/scope';
import { todayFor } from '../../server/userData/today';
import { rowHref } from '../transactions/listParams';
import { goalEditHref, goalPresetHref, goalTransferHref } from './goalLinks';

/** How many movements a detail lists (as the page before 3.4). */
const RECENT = 6;

/**
 * One overview and one archive list for each `UserData` and day: the procedures of one batch share them. A write
 * makes a new `UserData` on the next request, and the old entries go with it.
 */
const overviewCache = new WeakMap<UserData, Map<string, AccountsOverview>>();
const archiveCache = new WeakMap<UserData, Map<string, ArchiveList>>();

function overviewOf(scope: FinanceScope): AccountsOverview {
  const key = `${scope.today}|${scope.def.kind}|${scope.def.startDay}`;
  const cached = overviewCache.get(scope.data)?.get(key);
  if (cached !== undefined) return cached;
  const overview = accountsOverview({
    accounts: scope.data.accounts,
    txs: scope.data.transactions,
    today: scope.today,
    def: scope.def,
  });
  const byKey = overviewCache.get(scope.data) ?? new Map<string, AccountsOverview>();
  byKey.set(key, overview);
  overviewCache.set(scope.data, byKey);
  return overview;
}

/** The user's day of an instant: «archiviato il …» in the user's time zone. */
export function dayOfFor(settings: FinanceScope['settings']): (iso: string) => LocalDate {
  return (iso) => todayFor(settings, env().defaultTimeZone, new Date(iso)).today;
}

function archiveOf(scope: FinanceScope): ArchiveList {
  const key = `${scope.today}|${scope.settings.timeZone ?? ''}`;
  const cached = archiveCache.get(scope.data)?.get(key);
  if (cached !== undefined) return cached;
  const list = archiveList({
    accounts: scope.data.accounts,
    txs: scope.data.transactions,
    today: scope.today,
    dayOf: dayOfFor(scope.settings),
  });
  const byKey = archiveCache.get(scope.data) ?? new Map<string, ArchiveList>();
  byKey.set(key, list);
  archiveCache.set(scope.data, byKey);
  return list;
}

/** The text helpers of the goals (`@saldo/i18n`), with the scope's translator and money. */
function goalDepsOf(scope: FinanceScope): GoalTextDeps {
  return {
    t: scope.t,
    locale: scope.locale,
    money: (minor) => formatMoney(minor, scope.currency, scope.locale),
    today: scope.today,
    periodKind: scope.settings.periodKind,
  };
}

/** `attention` → the ring's `over` stroke, `done` → `done`, `plain` → `normal` (§5.13, §5.14). */
export type RingTone = 'normal' | 'over' | 'done';

function ringTone(progress: GoalProgress): RingTone {
  const tone = goalTone(progress);
  return tone === 'attention' ? 'over' : tone === 'plain' ? 'normal' : 'done';
}

// ── The overview ────────────────────────────────────────────────────────────

export interface OverviewRowView {
  id: string;
  name: string;
  icon: string;
  colorIndex: number;
  /**
   * The second line (`subOf` of the mockup): «Addebito il {date} su {account}», «{n} obiettivi · {x} liberi»,
   * or the type label. Formatted on the server.
   */
  subtitle: string;
  /** The bank balance: below zero for a card in debt (mockup `accRow`). */
  amount: number;
  /** True for a card in debt: the sub-amount reads «da rimborsare» in place of the period net. */
  owes: boolean;
  /** `periodNet` of the row: «{±x} in questo periodo». */
  periodNet: number;
  /** The sparkline: the bank balance at each month end. */
  series: number[];
}

export interface GoalRowView {
  id: string;
  name: string;
  icon: string;
  colorIndex: number;
  saved: number;
  target: number;
  ratio: number;
  /** The pace tick of the ring; null once reached or expired. */
  pace: number | null;
  tone: RingTone;
  /** «340,00 € di 1.200,00 € · entro 12 mar» (`goals.savedOf` and the deadline). */
  subtitle: string;
  /** Under the percentage: «Raggiunto · da chiudere», «120,00 € indietro», «nei tempi». */
  status: string;
  /** The whole row for a screen reader (`goalLabel`). */
  label: string;
}

export interface GoalPresetView {
  key: string;
  name: string;
  hint: string;
  href: string;
  icon: IconName;
  colorIndex: number;
}

export interface OverviewSection {
  empty: boolean;
  netWorth: number;
  spendable: number;
  /** The worth sparkline and «{±x} in 7 mesi». */
  trend: { points: number[]; change: number; months: number; monthDates: LocalDate[] };
  spending: OverviewRowView[];
  savings: OverviewRowView[];
  goals: GoalRowView[];
  goalStatus: { behind: number; reached: number };
  /** «Nuovo obiettivo» shows when a live account can hold a goal (`pocketParentCandidates`). */
  canAddGoal: boolean;
  /** The three presets of the empty «Obiettivi» (W11). */
  presets: GoalPresetView[];
  archiveCount: number;
  /** The account the desktop opens without a selection: the first of «Da spendere», or null. */
  firstId: string | null;
  /** The types of «Che conto vuoi aggiungere?»: the ones a new account may take. */
  types: AccountType[];
}

function goalRow(view: GoalView, scope: FinanceScope): GoalRowView {
  const deps = goalDepsOf(scope);
  const { progress, account } = view;
  const deadline = account.goalDeadline ?? null;
  const subtitle = [
    scope.t('goals.savedOf', {
      saved: deps.money(progress.saved),
      target: deps.money(progress.target),
    }),
    deadline === null
      ? scope.t('goals.noDeadline')
      : scope.t('goals.by', { date: deadlineLabel(deadline, scope.today, scope.locale) }),
  ].join(' · ');
  const status =
    progress.state === 'reached'
      ? `${scope.t('goals.statusReached')} · ${scope.t('goals.toClose')}`
      : goalStatus(view, deps);
  return {
    id: account.id,
    name: account.name,
    icon: account.icon,
    colorIndex: account.colorIndex,
    saved: progress.saved,
    target: progress.target,
    ratio: progress.ratio,
    pace: goalPace(progress),
    tone: ringTone(progress),
    subtitle,
    status,
    label: goalLabel(view, deps),
  };
}

export function overviewSection(scope: FinanceScope): OverviewSection {
  const overview = overviewOf(scope);
  const { t, locale, currency, data } = scope;
  const money = (minor: number) => formatMoney(minor, currency, locale);
  const names = new Map(data.accounts.map((account) => [account.id, account.name]));
  const row = (item: AccountsOverview['spending'][number]): OverviewRowView => {
    const { account } = item;
    let subtitle: string;
    if (item.charge !== null) {
      const date = formatDayMonth(item.charge.date, locale);
      const payer =
        item.charge.paymentAccountId === null ? undefined : names.get(item.charge.paymentAccountId);
      subtitle =
        payer === undefined
          ? t('accounts.chargedOnDay', { date })
          : t('accounts.chargedOn', { date, account: payer });
    } else if (item.goalCount > 0) {
      subtitle = plural(t, locale, 'accounts.goalsFree', item.goalCount, {
        amount: money(item.free),
      });
    } else {
      subtitle = t(`accountTypes.${account.type}`);
    }
    const owes = account.type === 'credit_card' && item.balance < 0;
    return {
      id: account.id,
      name: account.name,
      icon: account.icon,
      colorIndex: account.colorIndex,
      subtitle,
      amount: item.balance,
      owes,
      periodNet: item.periodNet,
      series: item.series,
    };
  };
  const presets = goalPresets({
    text: {
      emergency: t('goals.presetEmergency'),
      trip: t('goals.presetTrip'),
      tripName: t('goals.presetTripName'),
      purchase: t('goals.presetPurchase'),
      other: t('goals.presetOther'),
    },
    emergency: emergencyFundTarget({ txs: data.transactions, def: scope.def, today: scope.today }),
  })
    .filter((preset) => preset.key !== 'other')
    .map((preset) => ({
      key: preset.key,
      name: preset.label,
      href: goalPresetHref(preset),
      icon: preset.icon,
      colorIndex: preset.colorIndex,
      hint:
        preset.key === 'emergency'
          ? preset.amount === null
            ? t('goals.presetEmergencyHintNone')
            : t('goals.presetEmergencyHint', { amount: money(preset.amount) })
          : preset.key === 'trip'
            ? t('goals.presetTripHint')
            : t('goals.presetPurchaseHint'),
    }));
  const spending = overview.spending.map(row);
  const savings = overview.savings.map(row);
  return {
    empty: spending.length === 0 && savings.length === 0,
    netWorth: overview.netWorth,
    spendable: overview.spendable,
    trend: {
      points: overview.trend.points,
      change: overview.trend.change,
      months: overview.trend.points.length,
      // The phone layout draws the whole line, with its months (mockup `worthCard`, 390 px).
      monthDates: monthEndDates(scope.today, overview.trend.points.length),
    },
    spending,
    savings,
    goals: overview.goals.map((view) => goalRow(view, scope)),
    goalStatus: { behind: overview.goalStatus.behind, reached: overview.goalStatus.reached },
    canAddGoal: pocketParentCandidates(data.accounts).length > 0,
    presets,
    archiveCount: overview.archiveCount,
    // Without a spending account, the first savings account: the right card is never empty with accounts.
    firstId: spending[0]?.id ?? savings[0]?.id ?? null,
    types: [...ACCOUNT_TYPES],
  };
}

// ── The movements of a detail ───────────────────────────────────────────────

export interface RecentRowView {
  id: string;
  /** The row in Transactions, in its period. */
  href: string;
  icon: string;
  colorIndex: number;
  title: string;
  /** «12 nov». */
  subtitle: string;
  amount: { minor: number; sign: 'always' | 'negative' | 'never'; muted: boolean };
}

function recentOf(scope: FinanceScope, accountId: string): RecentRowView[] {
  const { data, today, def, t, locale } = scope;
  const names = new Map(data.accounts.map((account) => [account.id, account.name]));
  const categories = new Map(data.categories.map((category) => [category.id, category]));
  return data.transactions
    .filter(
      (tx) => tx.date <= today && (tx.accountId === accountId || tx.toAccountId === accountId),
    )
    .sort(newestFirst)
    .slice(0, RECENT)
    .map((tx) => {
      const row = transactionRow(tx, {
        category: (id) => categories.get(id),
        accountName: (id) => names.get(id) ?? '',
        kindLabel: (kind) => t(`kinds.${kind}`),
        viewpointAccountId: accountId,
      });
      return {
        id: tx.id,
        href: rowHref(tx, def, today),
        icon: row.icon,
        colorIndex: row.colorIndex,
        title: row.title,
        // «13 nov · Rimborsi» (mockup `detailOf`): the day, then the category or «Trasferimento».
        subtitle: `${formatDayMonth(tx.date, locale)} · ${row.subtitle}`,
        amount: { minor: row.amount.minor, sign: row.amount.signDisplay, muted: row.amount.muted },
      };
    });
}

// ── The detail of an account ────────────────────────────────────────────────

export interface CardBoxView {
  accrued: number | null;
  /** The day after the last close, formatted: «dal {date}». */
  accruedSince: string | null;
  /** The next charge day, formatted. */
  nextCharge: string | null;
  /** The account that pays the card: «su {account}». */
  paymentAccount: string | null;
  due: { amount: number; date: string } | null;
  paid: boolean;
  /** «Salda carta», or null when there is nothing to settle. */
  settleHref: string | null;
  /** `accounts.creditNote`, filled, or null without close day, charge day or payment account. */
  note: string | null;
}

export interface DetailSection {
  id: string;
  name: string;
  icon: string;
  colorIndex: number;
  /** The type label, and the institution when it has one: «Intesa Sanpaolo · Conto corrente». */
  subtitle: string;
  updatedAt: string;
  archived: boolean;
  /** «Saldo attuale» or «Da rimborsare», and its amount. */
  hero: { label: 'balance' | 'toRepay'; amount: number };
  /** The goals split. Empty without goals. */
  goals: { id: string; name: string; colorIndex: number; saved: number }[];
  free: number;
  /** «{n} obiettivi {x}»: what the open goals hold together (core `inGoals`). */
  inGoals: number;
  /** «Entrate» / «Uscite», and the range under them: «27 ott – 26 nov». */
  flows: { income: number; expenses: number; range: string };
  card: CardBoxView | null;
  /** Up to 6 rows, the newest first. */
  recent: RecentRowView[];
  /** The read-only detail: «Saldo al …» and «Ultimo movimento il …». Null on a live account. */
  archive: { archivedOn: string; lastMovement: string | null } | null;
  /** False while it holds open goals: the foot shows `accounts.closeGoalsFirst` with `openGoals`. */
  canArchive: boolean;
  openGoals: number;
  links: {
    /** `/transactions?new&from=<id>&kind=transfer`. */
    transfer: string;
    /** «Vedi tutte le transazioni»: `/transactions?account=<id>`. */
    all: string;
  };
}

function settleHref(draft: CreditSettlementDraft, description: string): string {
  const params = new URLSearchParams({
    kind: 'transfer',
    to: draft.toAccountId,
    amount: String(draft.amount),
    date: draft.date,
    description,
  });
  if (draft.fromAccountId !== null) params.set('from', draft.fromAccountId);
  return `/transactions?new&${params.toString()}`;
}

export function detailSection(scope: FinanceScope, id: string): DetailSection | null {
  const { data, today, def, t, locale } = scope;
  const detail = accountDetailView({
    accounts: data.accounts,
    txs: data.transactions,
    accountId: id,
    today,
    def,
  });
  if (detail === null) return null;
  const { account } = detail;
  const names = new Map(data.accounts.map((row) => [row.id, row.name]));
  const typeLabel = t(`accountTypes.${account.type}`);
  const box = detail.card;
  let card: CardBoxView | null = null;
  if (box !== null) {
    const paymentAccount =
      box.paymentAccountId === null ? null : (names.get(box.paymentAccountId) ?? null);
    const settlement = box.settlement;
    let href: string | null = null;
    if (settlement !== null && !detail.archived) {
      const { year, month } = parseLocalDate(settlement.statementDate);
      href = settleHref(
        settlement,
        t('accounts.settleDescription', {
          card: account.name,
          month: formatMonthYear({ year, month }, locale),
        }),
      );
    }
    card = {
      accrued: box.accrued,
      accruedSince: box.accruedSince === null ? null : formatDayMonth(box.accruedSince, locale),
      nextCharge: box.nextCharge === null ? null : formatDayMonth(box.nextCharge, locale),
      paymentAccount,
      due:
        box.due === null
          ? null
          : { amount: box.due.amount, date: formatDayMonth(box.due.date, locale) },
      paid: box.paid,
      settleHref: href,
      note:
        account.creditCloseDay !== null &&
        account.creditChargeDay !== null &&
        paymentAccount !== null
          ? t('accounts.creditNote', {
              close: account.creditCloseDay,
              charge: account.creditChargeDay,
              account: paymentAccount,
            })
          : null,
    };
  }
  const archive =
    detail.archived && account.archivedAt !== null
      ? {
          archivedOn: formatLongDate(dayOfFor(scope.settings)(account.archivedAt), locale),
          lastMovement:
            detail.lastMovement === null ? null : formatLongDate(detail.lastMovement, locale),
        }
      : null;
  const encoded = encodeURIComponent(account.id);
  return {
    id: account.id,
    name: account.name,
    icon: account.icon,
    colorIndex: account.colorIndex,
    subtitle:
      account.institution === null || account.institution === ''
        ? typeLabel
        : `${account.institution} · ${typeLabel}`,
    updatedAt: account.updatedAt,
    archived: detail.archived,
    hero:
      detail.due !== null && detail.due > 0
        ? { label: 'toRepay', amount: detail.due }
        : { label: 'balance', amount: detail.balance },
    goals: detail.goals.map((goal) => ({
      id: goal.account.id,
      name: goal.account.name,
      colorIndex: goal.account.colorIndex,
      saved: goal.saved,
    })),
    free: detail.free,
    inGoals: detail.inGoals,
    flows: {
      income: detail.flows.income,
      expenses: detail.flows.expenses,
      range: formatPeriodRange(detail.period, locale, today),
    },
    card,
    recent: recentOf(scope, account.id),
    archive,
    canArchive: canArchiveAccount(data.accounts, account.id),
    openGoals: detail.goals.length,
    links: {
      transfer: `/transactions?new&from=${encoded}&kind=transfer`,
      all: `/transactions?account=${encoded}`,
    },
  };
}

// ── The 8-month line of a detail ────────────────────────────────────────────

export interface TrendSection {
  points: number[];
  months: LocalDate[];
  negative: boolean;
}

export function trendSection(scope: FinanceScope, id: string): TrendSection | null {
  const account = scope.data.accounts.find((row) => row.id === id);
  if (account === undefined || isPocket(account)) return null;
  const points = bankBalanceSeries({
    accounts: scope.data.accounts,
    accountId: id,
    txs: scope.data.transactions,
    today: scope.today,
    months: ACCOUNT_TREND_MONTHS,
  });
  return {
    points,
    months: monthEndDates(scope.today, ACCOUNT_TREND_MONTHS),
    negative: (points[points.length - 1] ?? 0) < 0,
  };
}

// ── The card of an open goal ────────────────────────────────────────────────

export interface GoalSection extends GoalRowView {
  updatedAt: string;
  parentName: string;
  /** «Accantona» and «Preleva» only while the account of the goal is live. */
  parentLive: boolean;
  /** «di 1.200,00 €» and the deadline, or «senza scadenza». */
  ofLine: string;
  /** The sentence of today's goal panel: `action` holds `<b>`; `state` is plain. */
  sentence: { action: string; state: string | null };
  recent: RecentRowView[];
  links: {
    setAside: string | null;
    withdraw: string | null;
    edit: string;
  };
}

export function goalSection(scope: FinanceScope, id: string): GoalSection | null {
  const view = overviewOf(scope).goals.find((goal) => goal.account.id === id);
  if (view === undefined) return null;
  const { t, locale } = scope;
  const deps = goalDepsOf(scope);
  const { account, progress } = view;
  const parent = view.parent;
  const parentLive = parent !== undefined && parent.archivedAt === null;
  const { action, state } = goalSentence(view, deps);
  const deadline = account.goalDeadline ?? null;
  return {
    ...goalRow(view, scope),
    updatedAt: account.updatedAt,
    parentName: parent?.name ?? t('common.missing'),
    parentLive,
    ofLine: [
      t('goals.ofTarget', { amount: deps.money(progress.target) }),
      deadline === null
        ? t('goals.noDeadline')
        : t('goals.by', { date: formatLongDate(deadline, locale) }),
    ].join(' · '),
    sentence: { action: richText(action, t, locale), state },
    recent: recentOf(scope, account.id),
    links: {
      setAside:
        parentLive && parent !== undefined
          ? goalTransferHref(parent.id, account.id, account.name)
          : null,
      withdraw:
        parentLive && parent !== undefined
          ? goalTransferHref(account.id, parent.id, account.name)
          : null,
      edit: goalEditHref(account.id),
    },
  };
}

// ── «Archivio» ──────────────────────────────────────────────────────────────

export interface ArchivedAccountView {
  id: string;
  name: string;
  icon: string;
  colorIndex: number;
  type: string;
  archivedOn: string;
  balance: number;
}

export interface ClosedGoalView {
  id: string;
  name: string;
  icon: string;
  colorIndex: number;
  parentName: string;
  closedOn: string;
  saved: number;
  spent: number;
  returned: number;
  /** How it ended (core `closedGoalSummary`): the detail's sentence; `mixed` names both figures. */
  outcome: ClosedGoalOutcome;
  /** The row's figure: the larger of spent and returned. Null when the goal was empty. */
  lead: { kind: 'spent' | 'returned'; amount: number } | null;
  target: number;
  ratio: number;
  canRestore: boolean;
}

export interface ArchiveSection {
  accounts: ArchivedAccountView[];
  goals: ClosedGoalView[];
  count: number;
}

export function archiveSection(scope: FinanceScope): ArchiveSection {
  const list = archiveOf(scope);
  const { t, locale } = scope;
  return {
    accounts: list.accounts.map((item) => ({
      id: item.account.id,
      name: item.account.name,
      icon: item.account.icon,
      colorIndex: item.account.colorIndex,
      type: t(`accountTypes.${item.account.type}`),
      // The short date of the mockup («3 mar 2026»): the long one does not fit a 390 px row (conti R3).
      archivedOn: formatDayMonthYear(item.archivedOn, locale),
      balance: item.balance,
    })),
    goals: list.goals.map((item) => ({
      id: item.account.id,
      name: item.account.name,
      icon: item.account.icon,
      colorIndex: item.account.colorIndex,
      parentName: item.parent?.name ?? t('common.missing'),
      closedOn: formatLongDate(item.closedOn, locale),
      saved: item.summary.saved,
      spent: item.summary.spent,
      returned: item.summary.returned,
      outcome: item.summary.outcome,
      lead: item.summary.lead,
      target: item.target,
      ratio: item.ratio,
      canRestore: item.canRestore,
    })),
    count: list.count,
  };
}

// ── The account forms ───────────────────────────────────────────────────────

/** «Nuovo conto» and «Modifica conto» (§6.22 v2): the inputs of the core rules of the form. */
export interface FormSection {
  mode: 'new' | 'edit';
  id: string | null;
  /** The version the page read; sent back as `expectedUpdatedAt`. Null for a new account. */
  updatedAt: string | null;
  /** The stored name, for the archive confirm and the toasts. */
  name: string;
  initial: AccountFormValues;
  /** Every live account: `accountFormForType`, the chips of «Addebitata su». */
  accounts: {
    id: string;
    name: string;
    type: AccountType;
    archivedAt: string | null;
    icon: string;
    colorIndex: number;
  }[];
  /** `accountDraftTotals`. */
  refs: FormAccountRef[];
  balances: Record<string, number>;
  /** «Archivia conto» only when the account holds no open goal (§5.14). */
  canArchive: boolean;
  openGoals: number;
  minorDigits: MinorDigits;
  decimalSeparator: string;
  symbol: string;
  symbolPosition: 'prefix' | 'suffix';
}

export function formSection(scope: FinanceScope, id: string | null): FormSection | null {
  const { data, today, currency, locale } = scope;
  const { minorDigits } = getCurrency(currency);
  const editing = id === null ? undefined : data.accounts.find((row) => row.id === id);
  if (id !== null && (editing === undefined || isPocket(editing) || editing.archivedAt !== null)) {
    return null;
  }
  const balances = accountBalances(data.accounts, data.transactions, today);
  const parts = formatMoneyParts(0, currency, locale, 'never');
  return {
    mode: editing === undefined ? 'new' : 'edit',
    id: editing?.id ?? null,
    updatedAt: editing?.updatedAt ?? null,
    name: editing?.name ?? '',
    initial:
      editing === undefined
        ? emptyAccountForm()
        : accountFormFrom(
            editing,
            accountFormBalance(data.accounts, balances, editing.id),
            minorDigits,
          ),
    accounts: data.accounts
      .filter((row) => !isPocket(row) && row.archivedAt === null)
      .map((row) => ({
        id: row.id,
        name: row.name,
        type: row.type,
        archivedAt: row.archivedAt,
        icon: row.icon,
        colorIndex: row.colorIndex,
      })),
    refs: data.accounts.map((row) => ({
      id: row.id,
      type: row.type,
      openingBalance: row.openingBalance,
      includeInSpendable: row.includeInSpendable,
      archivedAt: row.archivedAt,
      creditCloseDay: row.creditCloseDay,
      creditChargeDay: row.creditChargeDay,
      parentAccountId: row.parentAccountId ?? null,
    })),
    balances: Object.fromEntries(balances),
    canArchive: editing !== undefined && canArchiveAccount(data.accounts, editing.id),
    openGoals:
      editing === undefined
        ? 0
        : data.accounts.filter(
            (row) => isPocket(row) && row.parentAccountId === editing.id && row.archivedAt === null,
          ).length,
    minorDigits,
    decimalSeparator: parts.decimalSeparator,
    symbol: parts.symbol,
    symbolPosition: parts.symbolPosition,
  };
}

// ── The goal forms ──────────────────────────────────────────────────────────

/** «In quale conto»: a candidate parent, with its free money (spec §6.37). */
export interface GoalAccountChoice {
  id: string;
  name: string;
  type: AccountType;
  free: number;
  icon: string;
  colorIndex: number;
}

/** «Nuovo obiettivo» and «Modifica obiettivo» (§6.37 v2). */
export interface GoalFormSection {
  mode: 'new' | 'edit';
  id: string | null;
  updatedAt: string | null;
  name: string;
  initial: GoalFormValues;
  /** The four preset chips; empty on an edit. */
  presets: GoalPreset[];
  candidates: GoalAccountChoice[];
  /** An edit: the goal's account, read-only (D4). */
  parent: { id: string; name: string } | null;
  /** An edit: «Messi da parte». */
  saved: number;
  /** An edit: the goal and its ledger, for `goalDraftPreview`. */
  pocket: {
    goal: { id: string; openingBalance: number; goalStartDate: LocalDate };
    txs: LedgerTx[];
  } | null;
  /** «Chiudi obiettivo» of the edit form. */
  close: { reached: boolean; parentName: string } | null;
  def: PeriodDef;
  today: LocalDate;
  minorDigits: MinorDigits;
  decimalSeparator: string;
  symbol: string;
  symbolPosition: 'prefix' | 'suffix';
}

/** The ledger fields of a row: what `goalDraftPreview` reads, and nothing more goes to the client. */
function ledgerOf(row: LedgerTx): LedgerTx {
  return {
    id: row.id,
    kind: row.kind,
    amount: row.amount,
    date: row.date,
    accountId: row.accountId,
    toAccountId: row.toAccountId,
    categoryId: row.categoryId,
    tagIds: row.tagIds,
    excludeFromTotals: row.excludeFromTotals,
    recurrenceId: row.recurrenceId,
    description: row.description,
  };
}

export function goalFormSection(
  scope: FinanceScope,
  id: string | null,
  presetParam: string | undefined,
): GoalFormSection | null {
  const { data, today, def, currency, locale, t } = scope;
  const { minorDigits } = getCurrency(currency);
  const balances = accountBalances(data.accounts, data.transactions, today);
  const parts = formatMoneyParts(0, currency, locale, 'never');
  const frame = {
    def,
    today,
    minorDigits,
    decimalSeparator: parts.decimalSeparator,
    symbol: parts.symbol,
    symbolPosition: parts.symbolPosition,
  };
  const candidates = pocketParentCandidates(data.accounts).map((row) => ({
    id: row.id,
    name: row.name,
    type: row.type,
    free: balances.get(row.id) ?? 0,
    icon: row.icon,
    colorIndex: row.colorIndex,
  }));

  if (id === null) {
    const presets = goalPresets({
      text: {
        emergency: t('goals.presetEmergency'),
        trip: t('goals.presetTrip'),
        tripName: t('goals.presetTripName'),
        purchase: t('goals.presetPurchase'),
        other: t('goals.presetOther'),
      },
      emergency: emergencyFundTarget({ txs: data.transactions, def, today }),
    });
    const key = goalPresetOf({ preset: presetParam });
    const preset = presets.find((entry) => entry.key === key);
    const base = newGoalForm(today, candidates);
    return {
      mode: 'new',
      id: null,
      updatedAt: null,
      name: '',
      initial:
        preset === undefined
          ? base
          : applyGoalPreset(base, preset, { today, minorDigits, candidates }),
      presets,
      candidates,
      parent: null,
      saved: 0,
      pocket: null,
      close: null,
      ...frame,
    };
  }

  const goal = data.accounts.find((row) => row.id === id);
  if (goal === undefined || !isPocket(goal) || goal.archivedAt !== null) return null;
  const parent = data.accounts.find((row) => row.id === goal.parentAccountId);
  const saved = balances.get(goal.id) ?? 0;
  const target = goal.goalTarget ?? 0;
  return {
    mode: 'edit',
    id: goal.id,
    updatedAt: goal.updatedAt,
    name: goal.name,
    initial: goalFormFrom(goal, minorDigits),
    presets: [],
    candidates,
    parent: parent === undefined ? null : { id: parent.id, name: parent.name },
    saved,
    pocket: {
      goal: {
        id: goal.id,
        openingBalance: goal.openingBalance,
        // The schema requires it on a pocket; today only answers a row that lacks it.
        goalStartDate: goal.goalStartDate ?? today,
      },
      txs: data.transactions
        .filter((row) => row.accountId === goal.id || row.toAccountId === goal.id)
        .map(ledgerOf),
    },
    close: {
      reached: target > 0 && saved >= target,
      parentName: parent?.name ?? t('common.missing'),
    },
    ...frame,
  };
}
