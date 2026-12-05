'use client';

import { makeTranslator, type Translate } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { type ReactNode, useMemo } from 'react';
import { useTRPC } from '../../client/trpc';
import type { ProfileMessages } from '../../i18n/profileMessages';
import { AppLink as Link } from '../AppLink';
import { AsyncSection } from '../AsyncSection';
import { Icon } from '../Icon';
import { PANEL_SLOT } from '../panelSlot';
import { SignOutButton } from '../SignOutButton';
import { SplitLayout } from '../SplitLayout';
import { ProfileMenu, type ProfileMenuGroup } from './ProfileMenu';
import styles from './profile.module.css';
import { WhoCard } from './WhoCard';

/** The page that is the list of groups below 760 px (B3). */
const INDEX_PATH = '/profile';

/**
 * Profilo's frame (redesign 3.6), which Admin shares (D13): the menu on the left and the page on the right. The
 * menu reads `profile.menu`; the page reads its own query. Below 760 px `/profile` is the menu alone, and a page
 * shows alone with «‹ Profilo». «Esci» stays outside the menu's boundary: it works while the menu fails.
 */
export function ProfileFrame({
  messages,
  children,
}: {
  messages: ProfileMessages;
  children: ReactNode;
}) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const index = usePathname() === INDEX_PATH;
  return (
    <div className={styles.frame} data-index={index ? '' : undefined}>
      <Link className={styles.back} href={INDEX_PATH} aria-label={t('web.profile.backLabel')}>
        <Icon name="chevL" size={16} />
        {t('profile.title')}
      </Link>
      <SplitLayout
        kind="menu"
        first={
          <div className={`${styles.menuCard} ${styles.menuColumn}`}>
            <AsyncSection
              skeleton={<div className={styles.menuSkeleton} aria-hidden="true" />}
              strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
            >
              <Menu t={t} />
            </AsyncSection>
            <SignOutButton
              variant="row"
              icon="arrowUR"
              className={styles.signOut}
              label={t('sync.signOut')}
              working={t('common.loading')}
            />
          </div>
        }
        second={
          <>
            <div className={styles.page}>{children}</div>
            {/* The old `PanelSwitch` pages open their panel here (B6). 3.6h removes it. */}
            <div id={PANEL_SLOT} className={styles.slot} />
          </>
        }
      />
    </div>
  );
}

function Menu({ t }: { t: Translate }) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.profile.menu.queryOptions());
  const groups: ProfileMenuGroup[] = [
    {
      title: t('profile.groupAccount'),
      items: [
        {
          href: '/profile/account',
          icon: 'settings',
          label: t('profile.title'),
          hint: data.hints.account,
        },
        {
          href: '/profile/passkeys',
          icon: 'key',
          label: t('web.passkeys.title'),
          hint: data.hints.passkeys,
        },
        {
          href: '/profile/preferences',
          icon: 'wrench',
          label: t('settings.preferences'),
          hint: data.hints.preferences,
          alsoCurrentAt: [INDEX_PATH],
        },
      ],
    },
    {
      title: t('profile.groupOrganise'),
      items: [
        {
          href: '/profile/categories',
          icon: 'grip',
          label: t('categories.title'),
          count: data.counts.categories,
        },
        { href: '/profile/tags', icon: 'tag', label: t('tags.title'), count: data.counts.tags },
        {
          href: '/profile/budgets',
          icon: 'target',
          label: t('budgets.title'),
          count: data.counts.budgets,
        },
        {
          href: '/profile/recurrences',
          icon: 'repeat',
          label: t('recurrence.title'),
          count: data.counts.recurrences,
          hint: data.hints.recurrences,
          // Plan 3.6c makes this page; it removes this line.
          prefetch: false,
        },
        {
          href: '/profile/goals',
          icon: 'piggy',
          label: t('goals.title'),
          count: data.counts.goals,
        },
      ],
    },
    {
      title: t('profile.groupConnections'),
      items: [
        {
          href: '/profile/connectors',
          icon: 'plug',
          label: t('web.connectors.title'),
          hint: data.hints.connectors,
        },
        {
          href: '/profile/data',
          icon: 'archive',
          label: t('web.data.title'),
          hint: data.hints.data,
          alsoCurrentAt: ['/profile/import'],
        },
      ],
    },
  ];
  if (data.admin !== null) {
    groups.push({
      title: t('profile.groupAdmin', { name: data.admin.instanceName }),
      items: [
        {
          href: '/admin/accounts',
          icon: 'shield',
          label: t('admin.nav.accounts'),
          count: data.admin.accounts,
        },
        {
          href: '/admin/invites',
          icon: 'key',
          label: t('admin.nav.invites'),
          count: data.admin.invites,
          hint: data.admin.invitesHint,
        },
        {
          href: '/admin/instance',
          icon: 'info',
          label: t('admin.nav.instance'),
          hint: data.admin.instanceName,
        },
        {
          href: '/admin/settings',
          icon: 'settings',
          label: t('admin.nav.settings'),
          hint: data.admin.registration,
        },
        { href: '/admin/mcp', icon: 'plug', label: t('admin.mcp.title'), hint: data.admin.mcp },
      ],
    });
  }
  return (
    <>
      <WhoCard
        name={data.who.name}
        email={data.who.email}
        initials={data.who.initials}
        adminLabel={data.who.admin ? t('admin.roleAdmin') : null}
      />
      <ProfileMenu label={t('profile.title')} groups={groups} />
    </>
  );
}
