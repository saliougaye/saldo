import type { ReactNode } from 'react';
import type { InstanceInfo } from '../../server/instance';
import { AuthFooter, Brand } from '../Brand';
import styles from './AuthSplit.module.css';

/** Below 900 px: `hide` drops the right column; `above` puts it above the form (the first-run preview, 3.7c). */
export type AsideNarrow = 'hide' | 'above';

export interface AuthSplitProps {
  /** The bar shows its name (whose server this is); the line under the form shows the version and the host. */
  instance: InstanceInfo;
  /** The «Indietro» row: a `BackButton`, or nothing. The row keeps its height when it is empty. */
  back?: ReactNode;
  /** The right column: `AuthArt` on sign in, recover, register and setup; the Home preview on the first run. */
  aside: ReactNode;
  asideNarrow?: AsideNarrow;
  /** The question: its dots, heading, fields and buttons. */
  children: ReactNode;
}

/**
 * «Modulo e anteprima» (redesign 3.7, E6, B1–B3): the frame of `/login`, `/recover`, `/register`, `/auth/mobile`,
 * `/setup` and the first run. It has no state, so a server page or a client island can draw it. The `(auth)`
 * layout and the layouts of `/setup` and `/onboarding` stop centring their column when a page draws it
 * (`app/(auth)/auth.module.css`, `[data-auth-split]`).
 */
export function AuthSplit({
  instance,
  back,
  aside,
  asideNarrow = 'hide',
  children,
}: AuthSplitProps) {
  return (
    <div className={styles.split} data-auth-split="" data-aside-narrow={asideNarrow}>
      <div className={styles.bar}>
        <Brand instanceName={instance.name} />
      </div>
      <div className={styles.formColumn}>
        <div className={styles.back}>{back}</div>
        <div className={styles.question}>{children}</div>
        <div className={styles.foot}>
          <AuthFooter version={instance.version} host={instance.host} />
        </div>
      </div>
      <aside className={styles.aside}>{aside}</aside>
    </div>
  );
}
