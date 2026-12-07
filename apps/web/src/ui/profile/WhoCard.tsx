import styles from './profile.module.css';

/** The head of the menu: the initials, the name, then the address and «Admin» for an admin. */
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
        <p className={styles.whoName}>{name}</p>
        {email === null && adminLabel === null ? null : (
          <p className={styles.whoLine}>
            {email === null ? null : <span className={styles.whoEmail}>{email}</span>}
            {adminLabel === null ? null : <span className={styles.badge}>{adminLabel}</span>}
          </p>
        )}
      </div>
    </div>
  );
}
