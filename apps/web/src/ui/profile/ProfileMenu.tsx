'use client';

import type { IconName } from '@saldo/ui';
import { usePathname } from 'next/navigation';
import { isCurrent } from '../../features/shell/nav';
import { AppLink as Link } from '../AppLink';
import { Icon } from '../Icon';
import styles from './profile.module.css';

export interface ProfileMenuItem {
  href: string;
  icon: IconName;
  label: string;
  count?: number;
  /** Shown only in the list below 760 px (B4). */
  hint?: string | null;
  /** A second path where this item is current: Preferenze on `/profile`, Dati on `/profile/import`. */
  alsoCurrentAt?: readonly string[];
  /** `false` for a page that a later plan makes: the prefetch of a 404 never settles, and keeps the network busy. */
  prefetch?: false;
}

export interface ProfileMenuGroup {
  title: string;
  items: readonly ProfileMenuItem[];
}

/**
 * The grouped menu of Profilo (redesign 3.6). `aria-current` needs the path: a client component. The hint is for
 * the eye only, as the page says the rest: the link is named by its label and its count.
 */
export function ProfileMenu({
  label,
  groups,
}: {
  label: string;
  groups: readonly ProfileMenuGroup[];
}) {
  const path = usePathname();
  return (
    <nav className={styles.menu} aria-label={label}>
      {groups.map((group) => (
        <div key={group.title} className={styles.group}>
          <h2 className={styles.groupTitle}>{group.title}</h2>
          <ul className={styles.items}>
            {group.items.map((item) => {
              const current =
                isCurrent(item.href, path) || (item.alsoCurrentAt ?? []).some((at) => at === path);
              return (
                <li key={item.href}>
                  <Link
                    className={styles.item}
                    href={item.href}
                    prefetch={item.prefetch}
                    aria-current={current ? 'page' : undefined}
                  >
                    <Icon name={item.icon} size={16} className={styles.itemIcon} />
                    <span className={styles.itemText}>
                      <span className={styles.itemLabel}>{item.label}</span>
                      {item.hint == null || item.hint === '' ? null : (
                        <span className={styles.hint} aria-hidden="true">
                          {item.hint}
                        </span>
                      )}
                    </span>
                    {item.count === undefined ? null : (
                      <span className={styles.count}>{item.count}</span>
                    )}
                    <Icon name="chevR" size={15} className={styles.chevron} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
