import type { MouseEvent } from 'react';

/**
 * A change of period that stays in the browser (spec 2026-12-07 §05). Next.js integrates `pushState` with its
 * router: `useSearchParams()` updates and the page draws the new period, and Back returns to the one before.
 * The server does not draw the page again.
 */
export function pushUrl(href: string): void {
  window.history.pushState(null, '', href);
}

/** A click that the page may take over: the main button, no modifier. The others open a tab or a window. */
export function isPlainClick(event: MouseEvent): boolean {
  return (
    event.button === 0 &&
    !event.defaultPrevented &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}
