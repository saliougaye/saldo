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
import { SignOutButton } from '../SignOutButton';
import { SplitLayout } from '../SplitLayout';
import { ProfileMenu, type ProfileMenuGroup } from './ProfileMenu';
import styles from './profile.module.css';
import { WhoCard } from './WhoCard';

/** The page that is the list of groups below 760 px (B3). */
const INDEX_PATH = '/profile';
const HOME_PATH = '/home';
/** Admin's pages keep «‹ Profilo» and their title above an in-place crumb (mockup `profilo.html`, 390 px). */
const ADMIN_PREFIX = '/admin/';

/**
 * Profilo's frame (redesign 3.6), which Admin shares (D13): the title «Profilo», then the menu on the left and the
 * page on the right. The menu reads `profile.menu`; the page reads its own query. Below 760 px `/profile` is the
 * menu alone under «‹ Home», and a page shows alone under «‹ Profilo» with its own name as the title. An editor
 * that opens in place has its own crumb, which replaces the head there. «Esci» stays outside the menu's boundary:
 * it works while the menu fails.
 */
export function ProfileFrame({
  messages,
  children,
}: {
  messages: ProfileMessages;
  children: ReactNode;
}) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const path = usePathname();
  const index = path === INDEX_PATH;
  const pageTitle = titleOf(path, t);
  return (
    <div
      className={styles.frame}
      data-index={index ? '' : undefined}
      data-admin={path.startsWith(ADMIN_PREFIX) ? '' : undefined}
    >
      {/* The head: «Profilo» above the menu and the page; below 760 px the page's own name under «‹ Profilo». */}
      <div className={styles.head}>
        <Link className={styles.home} href={HOME_PATH}>
          <Icon name="chevL" size={16} />
          {t('tabs.home')}
        </Link>
        <Link className={styles.back} href={INDEX_PATH} aria-label={t('web.profile.backLabel')}>
          <Icon name="chevL" size={16} />
          {t('profile.title')}
        </Link>
        <h1 className={`${styles.title} ${styles.titleWide}`}>{t('profile.title')}</h1>
        <h1 className={`${styles.title} ${styles.titleNarrow}`}>{pageTitle}</h1>
      </div>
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
              icon="logout"
              className={styles.signOut}
              label={t('sync.signOut')}
              working={t('common.loading')}
            />
          </div>
        }
        second={<div className={styles.page}>{children}</div>}
      />
    </div>
  );
}

/** The name of the page at `path`, for the head below 760 px: the label of its menu item. */
function titleOf(path: string, t: Translate): string {
  const match = PAGE_TITLES.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`));
  return match === undefined ? t('profile.title') : match[1](t);
}

const PAGE_TITLES: readonly (readonly [string, (t: Translate) => string])[] = [
  ['/profile/account', (t) => t('profile.title')],
  ['/profile/passkeys', (t) => t('web.passkeys.title')],
  ['/profile/preferences', (t) => t('settings.preferences')],
  ['/profile/categories', (t) => t('categories.title')],
  ['/profile/tags', (t) => t('tags.title')],
  ['/profile/budgets', (t) => t('budgets.title')],
  ['/profile/recurrences', (t) => t('recurrence.title')],
  ['/profile/goals', (t) => t('goals.title')],
  ['/profile/connectors', (t) => t('web.connectors.title')],
  ['/profile/data', (t) => t('web.data.title')],
  ['/profile/import', (t) => t('web.data.title')],
  ['/admin/accounts', (t) => t('admin.nav.accounts')],
  ['/admin/invites', (t) => t('admin.nav.invites')],
  ['/admin/instance', (t) => t('admin.nav.instance')],
  ['/admin/settings', (t) => t('admin.nav.settings')],
  ['/admin/mcp', (t) => t('admin.mcp.title')],
];

function Menu({ t }: { t: Translate }) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.profile.menu.queryOptions());
  const groups: ProfileMenuGroup[] = [
    {
      title: t('profile.groupAccount'),
      items: [
        {
          href: '/profile/account',
          icon: 'user',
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
          icon: 'sliders',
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
          icon: 'grid',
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
          icon: 'users',
          label: t('admin.nav.accounts'),
          count: data.admin.accounts,
        },
        {
          href: '/admin/invites',
          icon: 'mail',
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
        adminLabel={data.who.admin ? t('admin.title') : null}
      />
      <ProfileMenu label={t('profile.title')} groups={groups} />
    </>
  );
}
