import {
  archiveList,
  emergencyFundTarget,
  goalPresets,
  goalTone,
  goalViews,
  pocketParentCandidates,
} from '@saldo/core';
import { formatMoney, goalLabel, goalMeta, goalStatus } from '@saldo/i18n';
import { dayOfFor } from '../../../../features/accounts/accountsSections';
import { goalAccountsHref, goalPresetHref } from '../../../../features/accounts/goalLinks';
import { router, userProcedure } from '../../init';
import { financeScope } from '../../scope';

/**
 * Profilo → Obiettivi (§5.14, redesign 3.6, B13): the open goals with their ring, the closed ones with
 * «Ripristina». The goal forms live in Conti (3.5). Strings are made here: the island cannot import `goalOf`.
 */
export const goalsRouter = router({
  list: userProcedure.query(async ({ ctx }) => {
    const { data, t, locale, today, def, settings, currency } = await financeScope(ctx, undefined);
    const money = (minor: number) => formatMoney(minor, currency, locale);
    const goalDeps = { t, locale, money, today, periodKind: settings.periodKind };
    const open = goalViews(data.accounts, data.transactions, today, def).map((item) => {
      const tone = goalTone(item.progress);
      return {
        id: item.account.id,
        name: item.account.name,
        icon: item.account.icon,
        colorIndex: item.account.colorIndex,
        parentName: item.parent?.name ?? null,
        ratio: item.progress.ratio,
        tone:
          tone === 'attention'
            ? ('over' as const)
            : tone === 'plain'
              ? ('normal' as const)
              : ('done' as const),
        saved: money(item.progress.saved),
        // «1.250 € di 3.500 € · entro 31 ago 2027» and the state at the end (mockup `pGoals`).
        line: `${t('targets.spentOf', {
          amount: money(item.progress.saved),
          limit: money(item.progress.target),
        })} · ${goalMeta(item, goalDeps)}`,
        status: goalStatus(item, goalDeps),
        state: item.progress.state,
        label: goalLabel(item, goalDeps),
        href: goalAccountsHref(item.account.id),
      };
    });
    // The closed goals, newest first: the list of «Archivio» in Conti (core `archiveList`).
    const closed = archiveList({
      accounts: data.accounts,
      txs: data.transactions,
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
    const canCreate = pocketParentCandidates(data.accounts).length > 0;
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
      emergency: emergencyFundTarget({ txs: data.transactions, def, today }),
    })
      .filter((preset) => preset.key !== 'other')
      .map((preset) => ({
        key: preset.key,
        icon: preset.icon,
        colorIndex: preset.colorIndex,
        label: preset.label,
        hint:
          preset.key === 'emergency'
            ? preset.amount === null
              ? t('goals.presetEmergencyHintNone')
              : t('goals.presetEmergencyHint', { amount: money(preset.amount) })
            : preset.key === 'trip'
              ? t('goals.presetTripHint')
              : t('goals.presetPurchaseHint'),
        href: goalPresetHref(preset),
      }));
    return { open, closed, canCreate, presets };
  }),
});
