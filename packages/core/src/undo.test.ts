import { describe, expect, it } from 'vitest';
import { UNDO_WINDOW_MS, withinUndoWindow } from './undo';

describe('withinUndoWindow', () => {
  const at = '2026-11-19T10:00:00.000Z';
  const ms = Date.parse(at);

  it('accepts «Annulla» for 60 seconds (3.6i, U3)', () => {
    expect(withinUndoWindow(at, ms)).toBe(true);
    expect(withinUndoWindow(at, ms + UNDO_WINDOW_MS)).toBe(true);
  });

  it('refuses a late or a broken instant', () => {
    expect(withinUndoWindow(at, ms + UNDO_WINDOW_MS + 1)).toBe(false);
    expect(withinUndoWindow('not a date', ms)).toBe(false);
  });
});
