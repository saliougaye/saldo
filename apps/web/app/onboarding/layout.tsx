import type { ReactNode } from 'react';
import { TRPCReactProvider } from '../../src/client/trpc';
import styles from '../(auth)/auth.module.css';

/**
 * Decision 11 of 0.3e-1, redesign 3.7c: no top bar, because onboarding comes before the app has anything to put in
 * one. `AuthSplit` fills the window (3.7b B3: `.page:has([data-auth-split])`). The island writes through tRPC, so
 * the layout gives it the client (the `(app)` layout does the same for the app pages).
 */
export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <TRPCReactProvider>
      <main className={styles.page}>{children}</main>
    </TRPCReactProvider>
  );
}
