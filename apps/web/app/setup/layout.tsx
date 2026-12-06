import type { ReactNode } from 'react';
import { TRPCReactProvider } from '../../src/client/trpc';
import styles from '../(auth)/auth.module.css';

/**
 * 0.3h, redesign 3.7c: no top bar. `AuthSplit` fills the window (3.7b B3). The wizard writes through tRPC, so the
 * layout gives it the client.
 */
export default function SetupLayout({ children }: { children: ReactNode }) {
  return (
    <TRPCReactProvider>
      <main className={styles.page}>{children}</main>
    </TRPCReactProvider>
  );
}
