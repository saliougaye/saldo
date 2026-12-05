import { describe, expect, it } from 'vitest';
import { canonicalJson, signUndo, undoIsGenuine } from './undoToken';

const UNDO = {
  tagId: 'tag-1',
  deletedAt: '2026-09-15T18:00:00.000Z',
  transactions: [{ id: 't1' }],
};

describe('undo tokens (redesign 3.6, D4)', () => {
  it('accepts the token that the server issued to this user', () => {
    const token = signUndo('tag-delete', 'user-a', UNDO);
    expect(undoIsGenuine('tag-delete', 'user-a', token)).toBe(true);
  });

  it('refuses the token of another user, or of another kind of undo', () => {
    const token = signUndo('tag-delete', 'user-a', UNDO);
    expect(undoIsGenuine('tag-delete', 'user-b', token)).toBe(false);
    expect(undoIsGenuine('tag-merge', 'user-a', token)).toBe(false);
  });

  it('refuses a token with a changed field or a forged signature', () => {
    const token = signUndo('tag-delete', 'user-a', UNDO);
    expect(
      undoIsGenuine('tag-delete', 'user-a', { ...token, undo: { ...UNDO, tagId: 'tag-2' } }),
    ).toBe(false);
    expect(undoIsGenuine('tag-delete', 'user-a', { ...token, signature: 'x' })).toBe(false);
  });

  it('does not depend on the order of the keys', () => {
    expect(canonicalJson({ b: 1, a: [{ d: 2, c: null }] })).toBe(
      canonicalJson({ a: [{ c: null, d: 2 }], b: 1 }),
    );
    const token = signUndo('tag-delete', 'user-a', UNDO);
    const reordered = {
      transactions: UNDO.transactions,
      deletedAt: UNDO.deletedAt,
      tagId: UNDO.tagId,
    };
    expect(
      undoIsGenuine('tag-delete', 'user-a', { undo: reordered, signature: token.signature }),
    ).toBe(true);
  });
});
