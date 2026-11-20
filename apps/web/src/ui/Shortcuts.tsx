'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ignoresShortcut } from './isEditable';
import { useNavTransition } from './NavPending';
import { NEW_TRANSACTION_HREF, openNewTransaction } from './NewTransactionLink';

/**
 * The keys that work on every page of the shell (§17.1.7): `N` opens «Nuova transazione» — in
 * place on Transazioni, which answers the request, and on its page from anywhere else. Mounted
 * once in the `(app)` layout; it renders nothing. The top bar's link and the FAB are the same action
 * for a pointer.
 */
export function Shortcuts() {
  const router = useRouter();
  const startNav = useNavTransition();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // A page's own `N` (the composer of Home and Transazioni) handled it first.
      if (event.defaultPrevented) return;
      if (event.key !== 'n' && event.key !== 'N') return;
      if (ignoresShortcut(event)) return;
      event.preventDefault();
      if (!openNewTransaction(true)) startNav(() => router.push(NEW_TRANSACTION_HREF));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [router, startNav]);
  return null;
}
