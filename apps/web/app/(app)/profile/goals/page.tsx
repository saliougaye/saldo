import {
  archiveList,
  emergencyFundTarget,
  type GoalView,
  goalPresetOf,
  goalPresets,
  goalTone,
  goalViews,
  pocketParentCandidates,
} from '@saldo/core';
import { catalogs, formatMoney, type GoalTextDeps, goalOf } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { redirect } from 'next/navigation';
import { dayOfFor } from '../../../../src/features/accounts/accountsSections';
import {
  goalAccountsHref,
  goalEditHref,
  goalPresetHref,
  NEW_GOAL_HREF,
} from '../../../../src/features/accounts/goalLinks';
import { accountWriteErrors } from '../../../../src/features/accounts/writeErrors';
import { readPage } from '../../../../src/server/page/context';
import { AmountText } from '../../../../src/ui/AmountText';
import { AppLink as Link } from '../../../../src/ui/AppLink';
import { Icon } from '../../../../src/ui/Icon';
import { IconBox } from '../../../../src/ui/IconBox';
import { ListRow } from '../../../../src/ui/ListRow';
import { MoreRow, MoreRowLabel, moreRowLinkClassName } from '../../../../src/ui/MoreRow';
import { PickTileBody, pickTileClassName, pickTilesClassName } from '../../../../src/ui/PickTile';
import { SettingsBox, SettingsSection } from '../../../../src/ui/SettingsSection';
import { TargetRing } from '../../../../src/ui/TargetRing';
import styles from './goals.module.css';
import { RestoreGoal } from './RestoreGoal';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The ring beside a row: the same 28px Home and Conti draw. */
const ROW_RING = 28;

/**
 * Profilo → Obiettivi (§5.14, §17.1.7): the open goals with a ring each, the closed ones with «Ripristina». The
 * goal forms live in Conti's right card (redesign 3.5, D15): a row, «Nuovo obiettivo» and a preset link there,
 * and an old link (`?new`, `?g={id}`) redirects there. Figures are `goalViews`, which Home calls.
 */
export default async function ProfileGoalsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const page = await readPage(searchParams);
  const { t, locale, currency, today, def, settings, params } = page;
  // An old link keeps its preset (`?new&preset=trip`). An open goal opens its edit card; a closed one opens its
  // read-only card, because a closed goal has no edit form.
  if (params.new !== undefined) {
    const preset = goalPresetOf(params);
    redirect(preset === null ? NEW_GOAL_HREF : goalPresetHref({ key: preset }));
  }
  const items = goalViews(page.data.accounts, page.data.transactions, today, def);
  const goalParam = params.g;
  if (goalParam !== undefined && goalParam !== '') {
    const open = items.some((item) => item.account.id === goalParam);
    redirect(open ? goalEditHref(goalParam) : goalAccountsHref(goalParam));
  }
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
    <SettingsSection
      title={t('goals.title')}
      trailing={
        canCreate ? (
          <Link className={styles.newGoal} href={NEW_GOAL_HREF}>
            <Icon name="plus" size={16} />
            {t('goals.newGoal')}
          </Link>
        ) : null
      }
    >
      {items.length === 0 ? <p className={styles.note}>{t('goals.emptyBody')}</p> : null}
      {items.length === 0 && canCreate ? (
        <div className={styles.presets}>
          <div className={pickTilesClassName}>
            {presets.map((preset) => (
              <Link key={preset.key} className={pickTileClassName} href={goalPresetHref(preset)}>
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
            <Link className={moreRowLinkClassName} href={NEW_GOAL_HREF}>
              <MoreRowLabel label={t('goals.create')} />
            </Link>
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
              href={goalAccountsHref(item.account.id)}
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
                <span className={styles.faded}>
                  <IconBox name={row.icon as IconName} colorIndex={row.colorIndex} />
                </span>
              }
              title={row.name}
              subtitle={row.parentName}
              trailing={
                <RestoreGoal
                  id={row.id}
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
  );
}
