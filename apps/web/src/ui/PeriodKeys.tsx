'use client';

import { useEffect } from 'react';
import { pushUrl } from '../client/pushUrl';
import { ignoresShortcut } from './isEditable';

interface Props {
  /** The previous period's page, or null at the first one the page reaches. */
  previousHref: string | null;
  nextHref: string | null;
}

/**
 * Statistics (W6, open item 4): ← and → select the previous and the next period. Not while the
 * focus is in a field, and not while a dialog, a menu or a form owns the keys (`ignoresShortcut`).
 */
export function PeriodKeys({ previousHref, nextHref }: Props) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (event.shiftKey || ignoresShortcut(event)) return;
      if (document.querySelector('[role="dialog"][data-panel]') !== null) return;
      const href = event.key === 'ArrowLeft' ? previousHref : nextHref;
      if (href === null) return;
      event.preventDefault();
      pushUrl(href);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previousHref, nextHref]);
  return null;
}
