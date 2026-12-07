import type { IconName } from '@saldo/ui';
import type { NavItem } from '../features/shell/nav';
import { NavLink } from './NavLink';
import styles from './TabBar.module.css';

/**
 * Narrow screens only: the phone's four tabs, in the phone's order (§17.1.7). `label` names the landmark:
 * the top bar is visible at the same time now, and two navigations called the same thing are two the
 * screen reader cannot tell apart.
 *
 * There is no floating «+» (redesign v2): the phone frame of every mockup has none. Home and Transazioni have
 * their own add bar (`AddSheet`), and a global button covered the buttons of the other pages and their forms.
 */
export function TabBar({
  items,
  label,
}: {
  items: (NavItem & { label: string })[];
  label: string;
}) {
  return (
    <nav className={styles.bar} aria-label={label}>
      {items.map((item) => (
        <NavLink key={item.key} href={item.href} icon={item.icon as IconName} label={item.label} />
      ))}
    </nav>
  );
}
