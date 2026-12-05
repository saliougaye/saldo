import { AppLink as Link } from '../AppLink';
import { Icon } from '../Icon';
import styles from './profile.module.css';

/** «‹ Preferenze»: back to the page that opened an editor in place (redesign 3.6, B8). */
export function Crumb({ href, label }: { href: string; label: string }) {
  return (
    <Link className={styles.crumb} href={href}>
      <Icon name="chevL" size={16} />
      {label}
    </Link>
  );
}
