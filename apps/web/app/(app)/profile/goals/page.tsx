import {
  archiveList,
  emergencyFundTarget,
  type GoalView,
  getCurrency,
  goalPrefill,
  goalPresets,
  goalTone,
  goalViews,
  pocketParentCandidates,
} from '@saldo/core';
import { catalogs, formatMoney, formatMoneyParts, type GoalTextDeps, goalOf } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { dayOfFor } from '../../../../src/features/accounts/accountsSections';
import {
  type GoalFormView,
  goalFormView,
  goalParentOptions,
} from '../../../../src/features/accounts/formView';
import {
  goalAccountsHref,
  goalPresetHref,
  NEW_GOAL_HREF,
} from '../../../../src/features/accounts/goalLinks';
import { accountWriteErrors } from '../../../../src/features/accounts/writeErrors';
import { accountMessages } from '../../../../src/i18n/accountMessages';
import { readPage } from '../../../../src/server/page/context';
import { AmountText } from '../../../../src/ui/AmountText';
import { AppLink as Link } from '../../../../src/ui/AppLink';
import { Icon } from '../../../../src/ui/Icon';
import { IconBox } from '../../../../src/ui/IconBox';
import { ListRow } from '../../../../src/ui/ListRow';
import { MoreRow, MoreRowLabel, moreRowLinkClassName } from '../../../../src/ui/MoreRow';
import { PanelLink } from '../../../../src/ui/PanelNav';
import { type PanelSpec, PanelSwitch } from '../../../../src/ui/PanelSwitch';
import { PickTileBody, pickTileClassName, pickTilesClassName } from '../../../../src/ui/PickTile';
import { SettingsBox, SettingsSection } from '../../../../src/ui/SettingsSection';
import { TargetRing } from '../../../../src/ui/TargetRing';
import formStyles from '../../accounts/accountForms.module.css';
import { GoalForm, GoalFormProvider, type GoalFormSharedValue } from '../../accounts/GoalForm';
import { RestoreButton } from '../../accounts/RestoreButton';
import styles from './goals.module.css';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PATH = '/profile/goals';

/**
 * `?new` opens «Nuovo obiettivo» (only when an account can hold a goal), `?g={id}` one open goal;
 * `?new` wins. An id that is not an open goal opens nothing.
 */
const PANEL_PARAMS = { flags: ['new'], values: ['g'] } as const;

/** The ring beside a row: the same 28px Home and Conti draw. */
const ROW_RING = 28;

/**
 * Profilo → Obiettivi (§5.14, §17.1.7): the open goals with a ring each, the closed ones with
 * «Ripristina», and the goal form in the profile panel — `?new` for «Nuovo obiettivo», `?g={id}`
 * to edit one. Figures are `goalViews`, which Home calls; movements and «Chiudi» stay in Conti.
 */
export default async function ProfileGoalsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const page = await readPage(searchParams);
  const { t, locale, currency, today, def, settings, params } = page;
  const items = goalViews(page.data.accounts, page.data.transactions, today, def);
  // The closed goals, newest first: the list of «Archivio» in Conti (core `archiveList`).
  const closed = archiveList({
    accounts: page.data.accounts,
    txs: page.data.transactions,
    today,
    dayOf: dayOfFor(settings),
  }).goals.map((goal) => ({
    id: goal.account.id,
    name: goal.account.name,
    icon: goal.account.icon,
    colorIndex: goal.account.colorIndex,
    parentName: goal.parent?.name ?? '',
    canRestore: goal.canRestore,
  }));
  const canCreate = pocketParentCandidates(page.data.accounts).length > 0;

  const money = (minor: number) => formatMoney(minor, currency, locale);
  const goalDeps: GoalTextDeps = { t, locale, money, today, periodKind: settings.periodKind };
  const writeErrors = accountWriteErrors(catalogs[locale].web.accounts);

  const moneyParts = formatMoneyParts(0, currency, locale, 'never');
  // What every form shares goes once to the provider; a body gets only what is its own.
  const shared: GoalFormSharedValue = {
    parents: goalParentOptions(page.data),
    decimalSeparator: moneyParts.decimalSeparator,
    symbol: moneyParts.symbol,
    symbolPosition: moneyParts.symbolPosition,
    messages: accountMessages(catalogs[locale]),
  };
  const formOf = (id: string | null) =>
    goalFormView({
      data: page.data,
      today,
      currency,
      mode: id === null ? 'new' : 'edit',
      id,
      // W11: a preset's link fills in the name and the target of the new form.
      prefill: id === null ? goalPrefill(params, getCurrency(currency).minorDigits) : undefined,
    });
  const formBody = (form: GoalFormView, parentName: string | null) => (
    <>
      <GoalForm
        view={form}
        parentName={parentName}
        closeHref={PATH}
        afterSave={`${PATH}?g=__ID__`}
      />
      {form.id === null ? null : (
        <div className={styles.panelLinks}>
          <Link className={formStyles.actionLink} href={goalAccountsHref(form.id)}>
            {t('web.accounts.openInAccounts')}
          </Link>
        </div>
      )}
    </>
  );

  // Every panel the page can open, rendered here: a click only chooses one (`PanelSwitch`). A save
  // stays a navigation (to `?g=ID`), so the list shows what the server holds; «Apri in Conti» goes
  // to another page.
  const panels: Record<string, PanelSpec> = {};
  const fresh = canCreate ? formOf(null) : null;
  if (fresh !== null) {
    panels.new = {
      title: t('goals.newGoal'),
      form: true,
      body: formBody(fresh, null),
    };
  }
  for (const item of items) {
    const form = formOf(item.account.id);
    if (form === null) continue;
    panels[`g:${item.account.id}`] = {
      title: t('goals.editGoal'),
      form: true,
      body: formBody(form, item.parent?.name ?? null),
    };
  }

  // W11: the emergency fund is 3 times the median monthly spend; trip and purchase have no figure.
  // «Altro» is the «Qualcos’altro?» row below the tiles (redesign 3.5).
  const presets = goalPresets({
    text: {
      emergency: t('goals.presetEmergency'),
      trip: t('goals.presetTrip'),
      tripName: t('goals.presetTripName'),
      purchase: t('goals.presetPurchase'),
      other: t('goals.presetOther'),
    },
    emergency: emergencyFundTarget({ txs: page.data.transactions, def, today }),
  }).filter((preset) => preset.key !== 'other');

  const tone = (item: GoalView): 'normal' | 'over' | 'done' => {
    const value = goalTone(item.progress);
    return value === 'attention' ? 'over' : value === 'plain' ? 'normal' : 'done';
  };

  return (
    <GoalFormProvider value={shared}>
      <PanelSwitch
        baseHref={PATH}
        params={PANEL_PARAMS}
        panels={panels}
        closeLabel={t('common.close')}
        slot
      >
        <SettingsSection
          title={t('goals.title')}
          trailing={
            canCreate ? (
              <PanelLink className={styles.newGoal} href={NEW_GOAL_HREF}>
                <Icon name="plus" size={16} />
                {t('goals.newGoal')}
              </PanelLink>
            ) : null
          }
        >
          {items.length === 0 ? <p className={styles.note}>{t('goals.emptyBody')}</p> : null}
          {items.length === 0 && canCreate ? (
            <div className={styles.presets}>
              <div className={pickTilesClassName}>
                {presets.map((preset) => (
                  // A navigation, not a panel switch: the server fills the form from the link.
                  <Link
                    key={preset.key}
                    className={pickTileClassName}
                    href={goalPresetHref(preset)}
                  >
                    <PickTileBody
                      icon={preset.icon}
                      colorIndex={preset.colorIndex}
                      round
                      title={preset.label}
                      hint={
                        preset.key === 'emergency'
                          ? preset.amount === null
                            ? t('goals.presetEmergencyHintNone')
                            : t('goals.presetEmergencyHint', { amount: money(preset.amount) })
                          : preset.key === 'trip'
                            ? t('goals.presetTripHint')
                            : t('goals.presetPurchaseHint')
                      }
                    />
                  </Link>
                ))}
              </div>
              <MoreRow prompt={t('goals.somethingElse')}>
                <PanelLink className={moreRowLinkClassName} href={NEW_GOAL_HREF}>
                  <MoreRowLabel label={t('goals.create')} />
                </PanelLink>
              </MoreRow>
            </div>
          ) : null}
          {canCreate ? null : <p className={styles.note}>{t('web.accounts.goalNeedsAccount')}</p>}
          {items.length === 0 ? null : (
            <SettingsBox>
              {items.map((item) => (
                <ListRow
                  key={item.account.id}
                  open
                  href={`${PATH}?g=${item.account.id}`}
                  selectId={`g:${item.account.id}`}
                  leading={
                    <TargetRing
                      size={ROW_RING}
                      ratio={item.progress.ratio}
                      pace={null}
                      tone={tone(item)}
                      icon={item.account.icon as IconName}
                      colorIndex={item.account.colorIndex}
                    />
                  }
                  title={item.account.name}
                  subtitle={item.parent?.name}
                  trailing={
                    <span className={styles.rowAmount}>
                      <AmountText minor={item.progress.saved} currency={currency} locale={locale} />
                      <span className={styles.rowOf}>{goalOf(item, goalDeps)}</span>
                    </span>
                  }
                />
              ))}
            </SettingsBox>
          )}

          {closed.length === 0 ? null : (
            <SettingsBox title={t('web.accounts.closedGoals')}>
              {closed.map((row) => (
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
            </SettingsBox>
          )}
        </SettingsSection>
      </PanelSwitch>
    </GoalFormProvider>
  );
}
