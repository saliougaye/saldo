import type { ReactNode } from 'react';
import { TRPCReactProvider } from '../../../../src/client/trpc';

/**
 * Redesign 3.7e (E15): the consent answer goes through tRPC, so the page gets the client. The `(auth)` layout still
 * draws the frame: this layout adds no element.
 */
export default function ConsentLayout({ children }: { children: ReactNode }) {
  return <TRPCReactProvider>{children}</TRPCReactProvider>;
}
