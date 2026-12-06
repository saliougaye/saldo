import {
  categoryListView,
  goalViews,
  readSettings,
  recurrenceListView,
  tagListView,
} from '@saldo/core';
import { LANGUAGE_NAMES } from '@saldo/i18n';
import { plural } from '@saldo/i18n/translate';
import { activeInviteCount } from '../../../../features/admin/invitesView';
import { registrationChoices } from '../../../../features/admin/settingsView';
import { initials } from '../../../../ui/initials';
import { isAdmin, listAccounts } from '../../../auth/admin';
import { isSyntheticEmail } from '../../../auth/email';
import { listInvites } from '../../../auth/invites';
import { listPasskeysForUser } from '../../../auth/passkeys';
import { describeInstance } from '../../../instance';
import { listConnectors } from '../../../mcp/connectors';
import { readServerSettings } from '../../../settings/serverSettings';
import { userProcedure } from '../../init';
import { financeScope } from '../../scope';

/** The Admin group of the menu: counts and hints, for an admin only. */
export interface ProfileMenuAdminGroup {
  instanceName: string;
  accounts: number;
  invites: number;
  invitesHint: string;
  registration: string | null;
  mcp: string;
}

/**
 * The frame of Profilo (redesign 3.6, B1): who is signed in, the counts of «Organizza», the hints of the list below
 * 760 px, and the Admin group for an admin. The role is read again here: the session's copy is good for a render
 * only. An admin who never onboarded still gets the frame: the counts are those of an empty projection.
 */
export const profileMenuProcedure = userProcedure.query(async ({ ctx }) => {
  const scope = await financeScope(ctx, undefined);
  const { data, t, locale, today, def } = scope;
  const settings = readSettings(data.settings);
  const [admin, passkeys, connectors] = await Promise.all([
    isAdmin(ctx.db, ctx.user.id),
    listPasskeysForUser(ctx.db, ctx.user.id),
    listConnectors(ctx.user.id),
  ]);
  const categories = categoryListView({
    categories: data.categories,
    transactions: data.transactions,
    recurrences: data.recurrences,
    budgets: data.budgets,
  });
  const recurrences = recurrenceListView(data.recurrences, today);
  const email = isSyntheticEmail(ctx.user.email) ? null : ctx.user.email;

  let adminGroup: ProfileMenuAdminGroup | null = null;
  if (admin) {
    const [accounts, invites, server] = await Promise.all([
      listAccounts(ctx.db),
      listInvites(ctx.db, ctx.now),
      readServerSettings(ctx.db),
    ]);
    const active = activeInviteCount(invites);
    const choice = registrationChoices().find((item) => item.value === server.registration.value);
    adminGroup = {
      instanceName: describeInstance(server.instanceName.value).name,
      accounts: accounts.length,
      invites: active,
      invitesHint: plural(t, locale, 'web.profile.hintInvites', active),
      registration: choice === undefined ? null : t(choice.labelKey),
      mcp: t(server.mcpEnabled.value ? 'web.profile.hintOn' : 'web.profile.hintOff'),
    };
  }

  return {
    who: { name: ctx.user.displayName, email, initials: initials(ctx.user.displayName), admin },
    counts: {
      categories: [...categories.expense, ...categories.income].reduce(
        (sum, row) => sum + 1 + row.children.length,
        0,
      ),
      tags: tagListView(data.tags, data.transactions).length,
      budgets: data.budgets.filter((budget) => budget.deletedAt === null).length,
      recurrences: recurrences.activeCount,
      goals: goalViews(data.accounts, data.transactions, today, def).length,
    },
    hints: {
      account: email,
      passkeys: plural(t, locale, 'admin.accounts.passkeys', passkeys.length),
      preferences: [
        // «Sistema» would read twice beside the theme's: the language in use says more.
        LANGUAGE_NAMES[settings.language === 'system' ? locale : settings.language],
        t(`profile.${settings.theme}`),
        settings.currency,
      ].join(' · '),
      connectors:
        connectors.length === 0
          ? null
          : plural(t, locale, 'web.profile.hintConnectors', connectors.length),
      data: t('web.profile.hintData'),
      recurrences: plural(t, locale, 'profile.hintRecurrences', recurrences.activeCount),
    },
    admin: adminGroup,
  };
});
