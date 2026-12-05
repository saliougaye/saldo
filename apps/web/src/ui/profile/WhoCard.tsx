import styles from './profile.module.css';

/** The head of the menu: the initials, the name, the address and «Admin» for an admin. */
export function WhoCard({
  name,
  email,
  initials,
  adminLabel,
}: {
  name: string;
  email: string | null;
  initials: string;
  /** «Admin», or null for a member. */
  adminLabel: string | null;
}) {
  return (
    <div className={styles.who}>
      <span className={styles.avatar} aria-hidden="true">
        {initials}
      </span>
      <div className={styles.whoText}>
        <p className={styles.whoName}>
          <span>{name}</span>
          {adminLabel === null ? null : <span className={styles.badge}>{adminLabel}</span>}
        </p>
        {email === null ? null : <span className={styles.whoEmail}>{email}</span>}
      </div>
    </div>
  );
}
