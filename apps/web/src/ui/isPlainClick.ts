import type { MouseEvent } from 'react';

/** A plain click. A modified one (a new tab, a new window) keeps the link's own behaviour. */
export function isPlainClick(event: MouseEvent): boolean {
  return !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0);
}
