import {
  type AccountType,
  accountTypesFor,
  addMonths,
  canArchiveAccount,
  emergencyFundTarget,
  type GoalProgress,
  type GoalView,
  goalCardStatus,
  goalPace,
  goalTone,
  goalViews,
  makeLocalDate,
  newestFirst,
  nextCreditChargeDate,
  parseLocalDate,
  pocketParentCandidates,
  pocketsOf,
  transactionRow,
} from '@saldo/core';
import {
  catalogs,
  formatDayMonth,
  formatDayMonthLong,
  formatLongDate,
  formatMoney,
  formatMoneyParts,
  formatPeriodTick,
  type GoalTextDeps,
  type GoalTextSubject,
  goalCardStatusText,
  goalLabel,
  goalSentence,
  goalStatus,
  plural,
  richText,
} from '@saldo/i18n';
import { accountTypeIcons, type IconName } from '@saldo/ui';
import { Fragment, type ReactNode } from 'react';
import { type AccountRowView, accountsView } from '../../../src/features/accounts/accountsView';
import { archivedView } from '../../../src/features/accounts/archivedView';
import { type AccountDetailView, accountDetail } from '../../../src/features/accounts/detailView';
import { type AccountFormView, accountFormView } from '../../../src/features/accounts/formView';
import {
  goalEditHref,
  goalExpenseHref,
  goalPresets,
  goalTransferHref,
  NEW_GOAL_HREF,
} from '../../../src/features/accounts/goalLinks';
import { accountWriteErrors } from '../../../src/features/accounts/writeErrors';
import { rowHref } from '../../../src/features/transactions/listParams';
import { accountMessages } from '../../../src/i18n/accountMessages';
import { readPage } from '../../../src/server/page/context';
import { AmountText } from '../../../src/ui/AmountText';
import { AppLink as Link } from '../../../src/ui/AppLink';
import { Sparkline } from '../../../src/ui/charts/Sparkline';
import { EmptyState } from '../../../src/ui/EmptyState';
import { Icon } from '../../../src/ui/Icon';
import { IconBox, paletteIndex } from '../../../src/ui/IconBox';
import { ListRow } from '../../../src/ui/ListRow';
import { MoreRow, MoreRowLabel, moreRowLinkClassName } from '../../../src/ui/MoreRow';
import { PanelLink } from '../../../src/ui/PanelNav';
import { type PanelSpec, PanelSwitch } from '../../../src/ui/PanelSwitch';
import { PickTileBody, pickTileClassName, pickTilesClassName } from '../../../src/ui/PickTile';
import { Section } from '../../../src/ui/Section';
import { TargetRing } from '../../../src/ui/TargetRing';
import { VisuallyHidden } from '../../../src/ui/VisuallyHidden';
import { AccountForm } from './AccountForm';
import {
  ArchiveAccount,
  ArchiveAccountShared,
  type ArchiveAccountSharedValue,
} from './ArchiveAccount';
import formStyles from './accountForms.module.css';
import styles from './accounts.module.css';
import { CloseGoal, CloseGoalShared, type CloseGoalSharedValue } from './CloseGoal';
import { NetWorthChart } from './NetWorthChart';
import { RestoreButton } from './RestoreButton';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PATH = '/accounts';

/** W11: the colour of each type's tile in «Which account do you want to add?», as the design draws it. */
const TYPE_TILE_COLORS: Record<AccountType, number> = {
  checking: 5,
  debit_card: 17,
  credit_card: 10,
  cash: 13,
  savings: 15,
  investment: 4,
  pocket: 14,
};

/** The ring on the goal panel: bigger, because there is nothing else in it to look at. */
const GOAL_RING = 72;

/** H9, W9: the ring of a goal row. */
const GOAL_ROW_RING = 40;

/** An account or category colour as the CSS variable the root layout injects. */
function tint(colorIndex: number | null | undefined): string | undefined {
  return colorIndex === null || colorIndex === undefined
    ? undefined
    : `var(--category-${paletteIndex(colorIndex)})`;
}

/** W9: the head of an account's or a goal's dialog — its icon, in its colour, in a round tile. */
function dialogIcon(account: { icon: string; colorIndex: number | null | undefined }) {
  return (
    <span className={styles.dialogIcon} style={{ color: tint(account.colorIndex) }}>
      <Icon name={account.icon as IconName} size={18} />
    </span>
  );
}

interface Segment {
  key: string;
  text: string;
  strong: boolean;
}

/** The catalogs' one piece of markup: `<b>` around the figure a goal sentence is about (§5.14). */
function segments(text: string): Segment[] {
  return text
    .split(/<b>|<\/b>/)
    .map((part, index) => ({ key: `${index}`, text: part, strong: index % 2 === 1 }));
}

/** What `<Trans>` does on the phone, for a server component with no i18next around it. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {segments(text).map((segment) =>
        segment.strong ? (
          <b key={segment.key}>{segment.text}</b>
        ) : (
          <Fragment key={segment.key}>{segment.text}</Fragment>
        ),
      )}
    </>
  );
}

/** `attention` → the ring's `over` stroke, `done` → `done`, `plain` → `normal` (§5.13, §5.14). */
function goalRingTone(progress: GoalProgress): 'normal' | 'over' | 'done' {
  const tone = goalTone(progress);
  return tone === 'attention' ? 'over' : tone === 'plain' ? 'normal' : 'done';
}

/**
 * Which query parameters open a panel (§17.1.7), with the precedence the page always had: `?new`
 * wins, then `?g=` over `?a=`, and a detail wins over `?archived`. `?a={id}&edit` is not a panel of
 * its own: `edit` is not a panel parameter, so a link to it changes more than the panel and
 * navigates, and the server then puts the edit form in place of the detail under `a:{id}`.
 */
const PANEL_PARAMS = {
  flags: ['new', 'archived'],
  values: ['g', 'a'],
  order: ['new', 'g', 'a', 'archived'],
} as const;

/** How many movements an account's or a goal's panel lists. */
const RECENT = 6;

/**
 * Conti on the web (§5.3, §5.14, §17.1.7): the band's two totals, the spendable and the savings
 * groups, and — in the trailing panel — one account's balance and recent movements (`?a=`) or one
 * pocket's goal (`?g=`). Every figure is `accountsView` and `accountDetail`, the same `@saldo/core`
 * the phone calls: nothing is added up here.
 *
 * The server renders the panel of every listed account and goal, «Nuovo conto» and the archived
 * list; a click only chooses the one to show (`PanelSwitch`). «Modifica conto» needs the account's
 * own balance, so it stays a navigation (`?a={id}&edit`), as a save, an archive and a close do.
 */
export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const page = await readPage(searchParams);
  const { t, locale, currency, today, def, params, settings } = page;
  const view = accountsView({ data: page.data, today, def });

  const money = (minor: number) => formatMoney(minor, currency, locale);
  const accountNames = new Map(page.data.accounts.map((row) => [row.id, row.name]));
  const accountsById = new Map(page.data.accounts.map((row) => [row.id, row]));
  const categories = new Map(page.data.categories.map((row) => [row.id, row]));

  const goalDeps: GoalTextDeps = {
    t,
    locale,
    money,
    today,
    periodKind: settings.periodKind,
  };

  const moneyParts = formatMoneyParts(0, currency, locale, 'never');
  const archived = archivedView(page.data);
  const archivedTotal = view.archivedCount + archived.goals.length;
  const writeErrors = accountWriteErrors(catalogs[locale].web.accounts);

  // W9: one row for each account — icon, name, the line, a small line of the balance, the balance.
  const accountRow = (row: AccountRowView) => {
    const detail = detailOf(row.account.id);
    const due = detail?.due ?? null;
    const owes = due !== null && due > 0;
    const change = detail === null ? 0 : detail.period.net;
    const line = [
      row.account.institution ?? t(`accountTypes.${row.account.type}`),
      t('accounts.periodDelta', { amount: formatMoney(change, currency, locale, 'always') }),
      row.pockets.length === 0 ? null : `${money(row.free)} ${t('goals.free')}`,
    ]
      .filter((part) => part !== null)
      .join(' · ');
    return (
      <PanelLink
        key={row.account.id}
        className={styles.acc}
        selectedClassName={styles.selected}
        selectId={`a:${row.account.id}`}
        href={`${PATH}?a=${row.account.id}`}
      >
        <IconBox name={row.account.icon as IconName} colorIndex={row.account.colorIndex} />
        <span className={styles.accText}>
          <b>{row.account.name}</b>
          <span>{line}</span>
        </span>
        <span className={styles.accSpark}>
          {detail === null || detail.series.length < 2 ? null : (
            <Sparkline series={detail.series} width={96} height={28} />
          )}
        </span>
        <span className={styles.accValue}>
          <AmountText minor={owes ? due : row.balance} currency={currency} locale={locale} />
          {owes ? <small>{t('accounts.toRepay')}</small> : null}
        </span>
      </PanelLink>
    );
  };

  // W9: the goals have a block of their own — the Home's goal row (H9), with the account it is in.
  const goalItems = goalViews(page.data.accounts, page.data.transactions, today, def);
  const goalStatusLine = goalCardStatusText(
    goalItems.length,
    goalCardStatus(goalItems.map((item) => ({ id: item.account.id, progress: item.progress }))),
    t,
    locale,
  );
  const canCreateGoal = pocketParentCandidates(page.data.accounts).length > 0;
  const presets = goalPresets({
    names: [t('goals.presetEmergency'), t('goals.presetHoliday'), t('goals.presetCar')],
    emergency: emergencyFundTarget({ txs: page.data.transactions, def, today }),
  });
  const presetHint = (preset: (typeof presets)[number]) =>
    preset.key === 'emergency'
      ? preset.amount === null
        ? t('goals.presetEmergencyHintNone')
        : t('goals.presetEmergencyHint', { amount: money(preset.amount) })
      : preset.key === 'holiday'
        ? t('goals.presetHolidayHint')
        : t('goals.presetCarHint');
  const goalRow = (item: GoalView) => {
    const tone = goalRingTone(item.progress);
    const parentId = item.account.parentAccountId;
    const parentName =
      parentId == null ? t('common.missing') : (accountNames.get(parentId) ?? t('common.missing'));
    return (
      <PanelLink
        key={item.account.id}
        className={styles.goal}
        selectedClassName={styles.selected}
        selectId={`g:${item.account.id}`}
        href={`${PATH}?g=${item.account.id}`}
      >
        <VisuallyHidden>{goalLabel(item, goalDeps)}</VisuallyHidden>
        <TargetRing
          size={GOAL_ROW_RING}
          ratio={item.progress.ratio}
          pace={goalPace(item.progress)}
          tone={tone}
          icon={item.account.icon as IconName}
          colorIndex={item.account.colorIndex}
        />
        <span className={styles.goalText} aria-hidden="true">
          <b>{item.account.name}</b>
          <span>
            {t('goals.savedOfIn', {
              saved: money(item.progress.saved),
              target: money(item.progress.target),
              account: parentName,
            })}
          </span>
        </span>
        <span className={styles.goalValue} aria-hidden="true">
          {t('targets.percent', { value: Math.round(item.progress.ratio * 100) })}
          <small className={tone === 'over' ? styles.attention : undefined}>
            {goalStatus(item, goalDeps)}
          </small>
        </span>
      </PanelLink>
    );
  };

  const empty = view.spending.length === 0 && view.savings.length === 0;

  // The movements of the panels, newest first, sorted once for every panel.
  const past = page.data.transactions.filter((tx) => tx.date <= today).sort(newestFirst);
  const recentOf = (accountId: string) =>
    past
      .filter((tx) => tx.accountId === accountId || tx.toAccountId === accountId)
      .slice(0, RECENT);

  const recentRow = (accountId: string, tx: (typeof past)[number]) => {
    const row = transactionRow(tx, {
      category: (categoryId) => categories.get(categoryId),
      accountName: (id) => accountNames.get(id) ?? '',
      kindLabel: (kind) => t(`kinds.${kind}`),
      viewpointAccountId: accountId,
    });
    return (
      <ListRow
        key={tx.id}
        href={rowHref(tx, def, today)}
        leading={
          // W9: the glyph in its category's colour, as on Transactions and the Home.
          <span className={styles.recentIcon} style={{ color: tint(row.colorIndex) }}>
            <Icon name={row.icon as IconName} size={18} />
          </span>
        }
        title={row.title}
        subtitle={formatDayMonth(tx.date, locale)}
        trailing={
          <AmountText
            minor={row.amount.minor}
            currency={currency}
            locale={locale}
            sign={row.amount.signDisplay}
            muted={row.amount.muted}
          />
        }
      />
    );
  };

  /** The account panel (§5.3): what it holds or owes, its sparkline, its statement and its period. */
  const accountBody = (selected: AccountDetailView) => {
    // A card in debt shows what it owes, everything else its balance — a card never holds a pocket
    // (§5.14), so its balance is always its own.
    const heroDue = selected.due !== null && selected.due > 0;
    const heroLabel = heroDue ? t('accounts.toRepay') : t('accounts.balance');
    const heroAmount = heroDue ? (selected.due ?? 0) : selected.balance;
    // The statement rows: the same figures, the same fallback date, as the phone's account screen
    // box (`apps/mobile/app/account/[id].tsx`).
    const statement = selected.statement;
    const statementDue = statement?.due ?? 0;
    const chargeDate = statementDue > 0 ? (statement?.chargeDate ?? null) : null;
    const statementPaid = statement !== null && statement.statement > 0 && statement.due === 0;
    const recent = recentOf(selected.account.id);
    // «Intesa Sanpaolo · Conto · 1482,15 € liberi»: only the parts the account has.
    const holdsGoals = pocketsOf(page.data.accounts, selected.account.id).length > 0;
    const subLine = [
      selected.account.institution ?? null,
      t(`accountTypes.${selected.account.type}`),
      holdsGoals ? `${money(selected.free)} ${t('goals.free')}` : null,
    ]
      .filter((part) => part !== null && part !== '')
      .join(' · ');
    return (
      <>
        <div className={styles.hero}>
          <span className={styles.label}>{heroLabel}</span>
          <AmountText minor={heroAmount} currency={currency} locale={locale} size="hero" />
          <span className={styles.subLine}>{subLine}</span>
        </div>
        <Sparkline series={selected.series} />

        {statement === null ? null : (
          <div className={styles.cardRows}>
            {selected.account.creditCloseDay === null ? null : (
              <ListRow
                title={t('accounts.accruedInCycle')}
                trailing={
                  <AmountText minor={selected.accrued ?? 0} currency={currency} locale={locale} />
                }
              />
            )}
            {selected.account.creditChargeDay === null ? null : (
              <ListRow
                title={t('accounts.nextCharge')}
                subtitle={
                  chargeDate === null
                    ? formatDayMonthLong(
                        nextCreditChargeDate(selected.account.creditChargeDay, today),
                        locale,
                      )
                    : `${formatDayMonthLong(chargeDate, locale)} · ${t('accounts.statementShort')}`
                }
                trailing={
                  chargeDate === null ? (
                    statementPaid ? (
                      <span className={styles.paid}>
                        <Icon name="check" size={14} />
                        {t('accounts.paidShort')}
                      </span>
                    ) : null
                  ) : (
                    <AmountText minor={statementDue} currency={currency} locale={locale} />
                  )
                }
              />
            )}
          </div>
        )}

        <div className={styles.periodTiles}>
          <div className={styles.tile}>
            <span className={styles.label}>{t('home.income')}</span>
            <AmountText
              minor={selected.period.income}
              currency={currency}
              locale={locale}
              positive={selected.period.income > 0}
            />
          </div>
          <div className={styles.tile}>
            <span className={styles.label}>{t('home.expenses')}</span>
            <AmountText minor={selected.period.spent} currency={currency} locale={locale} />
          </div>
        </div>

        <Section title={t('accounts.lastTransactions')}>
          {recent.length === 0 ? (
            <EmptyState title={t('transactions.empty')} />
          ) : (
            recent.map((tx) => recentRow(selected.account.id, tx))
          )}
        </Section>

        <div className={`${formStyles.actions} ${styles.dialogFoot}`}>
          {canArchiveAccount(page.data.accounts, selected.account.id) ? (
            <ArchiveAccount
              id={selected.account.id}
              updatedAt={selected.account.updatedAt}
              body={t('web.accounts.archiveBody', { name: selected.account.name })}
            />
          ) : (
            <span className={formStyles.muted}>{t('goals.closeFirst')}</span>
          )}
          <Link className={styles.primaryButton} href={`${PATH}?a=${selected.account.id}&edit`}>
            <Icon name="pencil" size={15} />
            {t('common.edit')}
          </Link>
        </div>
      </>
    );
  };

  /** The goal panel (§5.14): the ring, the sentence, the figures, the movements and the close. */
  const goalBody = (selected: AccountDetailView, goal: GoalProgress) => {
    const parentId = selected.account.parentAccountId;
    const goalParent = parentId == null ? null : (accountsById.get(parentId) ?? null);
    const parentLive = goalParent !== null && goalParent.archivedAt === null;
    const subject: GoalTextSubject = { account: selected.account, progress: goal };
    const { action, state } = goalSentence(subject, goalDeps);
    const recent = recentOf(selected.account.id);
    return (
      <>
        <div className={styles.goalHead}>
          <TargetRing
            size={GOAL_RING}
            ratio={goal.ratio}
            pace={goalPace(goal)}
            tone={goalRingTone(goal)}
            // The dialog's head shows the goal's icon: the ring here is the progress alone.
          />
          <div className={styles.goalFigures}>
            <AmountText minor={goal.saved} currency={currency} locale={locale} size="title" />
            <span className={styles.subLine}>
              {[
                t('goals.ofTarget', { amount: money(goal.target) }),
                selected.account.goalDeadline == null
                  ? t('goals.noDeadline')
                  : t('goals.by', { date: formatLongDate(selected.account.goalDeadline, locale) }),
              ].join(' · ')}
            </span>
          </div>
        </div>
        <p className={styles.sentence}>
          <Rich text={richText(action, t, locale)} />
          {state === null ? null : <span className={styles.note}> {state}</span>}
        </p>

        {parentLive ? (
          <div className={styles.goalActions}>
            <Link
              className={styles.button}
              href={goalTransferHref(parentId ?? '', selected.account.id, selected.account.name)}
            >
              <Icon name="plus" size={15} />
              {t('goals.setAside')}
            </Link>
            <Link
              className={styles.button}
              href={goalTransferHref(selected.account.id, parentId ?? '', selected.account.name)}
            >
              <Icon name="minus" size={15} />
              {t('goals.withdraw')}
            </Link>
          </div>
        ) : null}

        <div className={styles.cardRows}>
          <ListRow
            title={t('goals.parent')}
            trailing={
              <span className={styles.count}>{goalParent?.name ?? t('common.missing')}</span>
            }
          />
          <ListRow
            title={t('goals.deadline')}
            trailing={
              <span className={styles.count}>
                {selected.account.goalDeadline == null
                  ? t('goals.deadlineNone')
                  : formatLongDate(selected.account.goalDeadline, locale)}
              </span>
            }
          />
          <ListRow
            title={t('goals.createdOn')}
            trailing={
              <span className={styles.count}>
                {formatLongDate(selected.account.goalStartDate ?? today, locale)}
              </span>
            }
          />
        </div>

        <Section title={t('goals.movements')}>
          {recent.length === 0 ? (
            <EmptyState title={t('goals.noMovements')} />
          ) : (
            recent.map((tx) => recentRow(selected.account.id, tx))
          )}
        </Section>

        <div className={`${formStyles.actions} ${styles.dialogFoot}`}>
          <CloseGoal
            id={selected.account.id}
            updatedAt={selected.account.updatedAt}
            expenseHref={
              goal.saved > 0
                ? goalExpenseHref(selected.account.id, goal.saved, selected.account.name)
                : null
            }
            body={
              goal.saved > 0
                ? t('goals.closeBody', { amount: money(goal.saved) })
                : t('goals.closeEmpty')
            }
            returnTo={t('goals.returnTo', { name: goalParent?.name ?? '' })}
          />
          <Link className={styles.primaryButton} href={goalEditHref(selected.account.id)}>
            <Icon name="pencil" size={15} />
            {t('common.edit')}
          </Link>
        </div>
      </>
    );
  };

  const formBody = (form: AccountFormView, closeHref: string, archive?: ReactNode) => (
    <AccountForm
      view={form}
      locale={locale}
      currency={currency}
      decimalSeparator={moneyParts.decimalSeparator}
      symbol={moneyParts.symbol}
      symbolPosition={moneyParts.symbolPosition}
      messages={accountMessages(catalogs[locale])}
      closeHref={closeHref}
      afterSave={`${PATH}?a=__ID__`}
      archive={archive}
    />
  );

  // Every panel the page can open, rendered here: a click only chooses one (`PanelSwitch`).
  const panels: Record<string, PanelSpec> = {};
  // W11: a first step of an empty page opens the form with its type. Only a type the form offers.
  const typeParam = accountTypesFor(page.data.accounts, null).find((type) => type === params.type);
  const fresh = accountFormView({
    data: page.data,
    today,
    currency,
    mode: 'new',
    id: null,
    prefill:
      typeParam === undefined ? undefined : { type: typeParam, icon: accountTypeIcons[typeParam] },
  });
  if (fresh !== null) {
    panels.new = {
      title: t('accounts.newAccount'),
      form: true,
      bare: true,
      body: formBody(fresh, PATH),
    };
  }
  panels.archived = {
    title: t('web.accounts.archivedTitle'),
    body:
      archived.accounts.length === 0 && archived.goals.length === 0 ? (
        <EmptyState title={t('accounts.archivedEmpty')} />
      ) : (
        <>
          {archived.accounts.length === 0 ? null : (
            <Section title={t('web.accounts.archivedAccounts')}>
              {archived.accounts.map((row) => (
                <ListRow
                  key={row.id}
                  leading={
                    <span className={formStyles.faded}>
                      <IconBox name={row.icon as IconName} colorIndex={row.colorIndex} />
                    </span>
                  }
                  title={row.name}
                  subtitle={t('accounts.archivedBadge')}
                  trailing={
                    <RestoreButton
                      id={row.id}
                      kind="account"
                      label={t('accounts.restore')}
                      busyLabel={t('common.loading')}
                      errors={writeErrors}
                    />
                  }
                />
              ))}
            </Section>
          )}
          {archived.goals.length === 0 ? null : (
            <Section title={t('web.accounts.closedGoals')}>
              {archived.goals.map((row) => (
                <ListRow
                  key={row.id}
                  leading={
                    <span className={formStyles.faded}>
                      <IconBox name={row.icon as IconName} colorIndex={row.colorIndex} />
                    </span>
                  }
                  title={row.name}
                  subtitle={row.parentName}
                  trailing={
                    <RestoreButton
                      id={row.id}
                      kind="goal"
                      label={t('accounts.restore')}
                      busyLabel={t('common.loading')}
                      errors={writeErrors}
                      disabledNote={row.canRestore ? undefined : t('goals.parentArchived')}
                    />
                  }
                />
              ))}
            </Section>
          )}
        </>
      ),
  };

  // The listed accounts and goals, and the one the URL names when the list does not show it: a
  // transaction's panel links to the account of each side, which can be a pocket or an archived
  // account, and an MCP link can name any account or goal.
  const rows = [...view.spending, ...view.savings];
  const accountIds = new Set(rows.map((row) => row.account.id));
  const goalIds = new Set(rows.flatMap((row) => row.pockets.map((pocket) => pocket.account.id)));
  if (params.a !== undefined && params.a !== '') accountIds.add(params.a);
  if (params.g !== undefined && params.g !== '') goalIds.add(params.g);
  const detailOf = (id: string) => accountDetail({ data: page.data, id, today, def });

  // The head's sparkline: every live account's month-end balances, added up month by month.
  // `netWorth` sums every non-archived account, pockets included (each holds its own balance),
  // so the series does the same.
  const live = page.data.accounts.filter((account) => account.archivedAt === null);
  const netWorthSeries = live
    .map((account) => detailOf(account.id)?.series ?? [])
    .filter((series) => series.length > 0)
    .reduce<number[]>((sum, series) => series.map((value, index) => value + (sum[index] ?? 0)), []);
  // The change over the line: the last month-end less the first.
  const netWorthChange =
    netWorthSeries.length < 2 ? 0 : (netWorthSeries.at(-1) ?? 0) - (netWorthSeries[0] ?? 0);
  // One label for each month-end: the series ends with the month of today (`monthEndBalances`).
  const thisMonth = parseLocalDate(today);
  const netWorthMonths = netWorthSeries.map((_, index) => {
    const ym = addMonths(thisMonth, index - (netWorthSeries.length - 1));
    return formatPeriodTick(makeLocalDate(ym.year, ym.month, 1), 'month', locale);
  });

  // `?a={id}&edit` opens «Modifica conto» under the key `a:{id}` when that key is the one the URL
  // opens. The form needs the account's own balance, so only that account gets one, and a link to
  // it navigates. ✕ and «Annulla» go back to the detail, `?a={id}`: a navigation too.
  const editId =
    params.edit !== undefined && params.new === undefined && params.g === undefined
      ? params.a
      : undefined;
  const editing =
    editId === undefined
      ? null
      : accountFormView({ data: page.data, today, currency, mode: 'edit', id: editId });

  // W9: «Archivia» in the foot of «Modifica conto», as in the detail: only when the account can go.
  const editArchive = (id: string) => {
    const account = accountsById.get(id);
    if (account === undefined || !canArchiveAccount(page.data.accounts, id)) return undefined;
    return (
      <ArchiveAccount
        id={id}
        updatedAt={account.updatedAt}
        body={t('web.accounts.archiveBody', { name: account.name })}
        label={t('common.archive')}
      />
    );
  };

  for (const id of accountIds) {
    const key = `a:${id}`;
    if (editing !== null && editing.id === id) {
      panels[key] = {
        title: t('accounts.editAccount'),
        form: true,
        bare: true,
        closeTo: key,
        body: formBody(editing, `${PATH}?a=${id}`, editArchive(id)),
      };
      continue;
    }
    const detail = detailOf(id);
    if (detail === null) continue;
    panels[key] = {
      title: detail.account.name,
      icon: dialogIcon(detail.account),
      body: accountBody(detail),
    };
  }
  for (const id of goalIds) {
    const detail = detailOf(id);
    if (detail === null || detail.goal === null) continue;
    panels[`g:${id}`] = {
      title: detail.account.name,
      icon: dialogIcon(detail.account),
      body: goalBody(detail, detail.goal),
    };
  }

  const archiveShared: ArchiveAccountSharedValue = {
    afterHref: PATH,
    strings: {
      action: t('accounts.archive'),
      title: t('accounts.archive'),
      confirm: t('common.archive'),
      cancel: t('common.cancel'),
      busy: t('common.loading'),
      errors: writeErrors,
    },
  };
  const closeGoalShared: CloseGoalSharedValue = {
    afterHref: PATH,
    strings: {
      action: t('goals.close'),
      fundedTitle: t('goals.closeTitle'),
      confirm: t('goals.confirmClose'),
      recordExpense: t('goals.recordExpense'),
      cancel: t('common.cancel'),
      busy: t('common.loading'),
      errors: writeErrors,
    },
  };

  return (
    <ArchiveAccountShared value={archiveShared}>
      <CloseGoalShared value={closeGoalShared}>
        <div className={styles.layout}>
          <PanelSwitch
            baseHref={PATH}
            params={PANEL_PARAMS}
            panels={panels}
            closeLabel={t('common.close')}
          >
            <div className={styles.list}>
              <div className={styles.titleRow}>
                <h1 className={styles.title}>{t('accounts.title')}</h1>
                <PanelLink className={styles.newAccount} href={`${PATH}?new`}>
                  <Icon name="plus" size={16} />
                  {t('accounts.newAccount')}
                </PanelLink>
              </div>

              {/* Net worth: the big figure, the spendable total under it, the line on the right.
                  With no account it is 0 and says nothing: the types come first (W11). */}
              {empty ? null : (
                <section
                  className={`${styles.box} ${styles.worth}`}
                  aria-label={t('accounts.netWorth')}
                >
                  <div className={styles.worthFigures}>
                    <div className={styles.figure}>
                      <span className={styles.label}>{t('accounts.netWorth')}</span>
                      <AmountText
                        minor={view.netWorth}
                        currency={currency}
                        locale={locale}
                        size="hero"
                      />
                    </div>
                    <div className={`${styles.figure} ${styles.spendable}`}>
                      <span className={styles.label}>{t('accounts.spendable')}</span>
                      <AmountText
                        minor={view.spendable}
                        currency={currency}
                        locale={locale}
                        size="headline"
                      />
                      <span className={styles.note}>{t('accounts.spendableNote')}</span>
                    </div>
                  </div>
                  {netWorthSeries.length < 2 ? null : (
                    <div className={styles.worthTrend}>
                      <div className={styles.worthTrendHead}>
                        <span className={styles.label}>
                          {plural(t, locale, 'accounts.netWorthTrend', netWorthSeries.length)}
                        </span>
                        <AmountText
                          minor={netWorthChange}
                          currency={currency}
                          locale={locale}
                          size="footnote"
                          sign="always"
                        />
                      </div>
                      <NetWorthChart series={netWorthSeries} labels={netWorthMonths} />
                    </div>
                  )}
                </section>
              )}

              {empty ? (
                <section className={styles.box}>
                  <h2 className={styles.boxTitle}>{t('accounts.whichType')}</h2>
                  <p className={styles.lead}>{t('accounts.whichTypeBody')}</p>
                  <div className={pickTilesClassName}>
                    {accountTypesFor(page.data.accounts, null).map((type) => (
                      <PanelLink
                        key={type}
                        className={pickTileClassName}
                        href={`${PATH}?new&type=${type}`}
                      >
                        <PickTileBody
                          icon={accountTypeIcons[type]}
                          colorIndex={TYPE_TILE_COLORS[type]}
                          title={t(`accountTypes.${type}`)}
                          hint={t(`accounts.typeHint.${type}`)}
                        />
                      </PanelLink>
                    ))}
                  </div>
                </section>
              ) : (
                <>
                  <section className={styles.box}>
                    <div className={styles.boxHead}>
                      <h2 className={styles.boxTitle}>{t('accounts.spending')}</h2>
                      <span className={styles.meta}>
                        {plural(t, locale, 'accounts.count', view.spending.length)}
                      </span>
                    </div>
                    <div className={styles.rows}>{view.spending.map(accountRow)}</div>
                  </section>

                  {view.savings.length === 0 ? null : (
                    <section className={styles.box}>
                      <div className={styles.boxHead}>
                        <h2 className={styles.boxTitle}>{t('accounts.savings')}</h2>
                        <span className={styles.meta}>{t('accounts.outsideSpendable')}</span>
                      </div>
                      <div className={styles.rows}>{view.savings.map(accountRow)}</div>
                    </section>
                  )}

                  {/* W9: the goals, in a block of their own. */}
                  <section className={styles.box}>
                    <div className={styles.boxHead}>
                      <h2 className={styles.boxTitle}>{t('goals.title')}</h2>
                      {goalItems.length === 0 ? null : (
                        <span className={styles.meta}>{goalStatusLine}</span>
                      )}
                      {/* With no goal, the empty block below has its own first step. */}
                      {goalItems.length === 0 || !canCreateGoal ? null : (
                        <Link className={styles.headLink} href={NEW_GOAL_HREF}>
                          <Icon name="plus" size={15} />
                          {t('goals.newGoal')}
                        </Link>
                      )}
                    </div>
                    {goalItems.length === 0 ? (
                      <div className={styles.empty}>
                        <EmptyState title={t('goals.empty')} body={t('goals.emptyBody')} />
                        {canCreateGoal ? (
                          <>
                            <div className={pickTilesClassName}>
                              {presets.map((preset) => (
                                <Link
                                  key={preset.key}
                                  className={pickTileClassName}
                                  href={preset.href}
                                >
                                  <PickTileBody
                                    icon={preset.icon}
                                    colorIndex={preset.colorIndex}
                                    round
                                    title={preset.name}
                                    hint={presetHint(preset)}
                                  />
                                </Link>
                              ))}
                            </div>
                            <MoreRow prompt={t('goals.somethingElse')}>
                              <Link className={moreRowLinkClassName} href={NEW_GOAL_HREF}>
                                <MoreRowLabel label={t('goals.create')} />
                              </Link>
                            </MoreRow>
                          </>
                        ) : null}
                      </div>
                    ) : (
                      <div className={styles.goals}>{goalItems.map(goalRow)}</div>
                    )}
                  </section>
                </>
              )}

              {archivedTotal === 0 ? null : (
                <ListRow
                  open
                  href={`${PATH}?archived`}
                  selectId="archived"
                  title={t('profile.archivedAccounts')}
                  trailing={<span className={styles.count}>{archivedTotal}</span>}
                />
              )}
            </div>
          </PanelSwitch>
        </div>
      </CloseGoalShared>
    </ArchiveAccountShared>
  );
}
