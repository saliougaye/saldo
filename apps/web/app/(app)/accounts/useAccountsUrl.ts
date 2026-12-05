'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/** What the right card shows. */
export type Selection =
  | { kind: 'account'; id: string; edit: boolean }
  | { kind: 'goal'; id: string }
  | { kind: 'new'; type: string | null }
  | null;

export interface AccountsUrl {
  /** What the URL names. Null: nothing (the desktop shows `firstId`). */
  selection: Selection;
  /** `?archive`, or `?archived` of an old link. */
  archiveOpen: boolean;
  /** Selects a card. `archiveOpen` changes «Archivio» in the same write; without it «Archivio» stays as it is. */
  select: (next: Selection, options?: { archiveOpen?: boolean }) => void;
  setArchiveOpen: (open: boolean) => void;
}

/** The parameters this page reads. The others (a period of another page, for one) stay in the URL. */
const OWN_PARAMS = ['a', 'g', 'new', 'type', 'edit', 'archive', 'archived'];

interface UrlState {
  selection: Selection;
  archiveOpen: boolean;
}

function nonEmpty(value: string | null): string | null {
  return value === null || value === '' ? null : value;
}

/** The precedence of the page before 3.4: `?new` wins, then `?g=` over `?a=`. */
function stateOf(search: URLSearchParams): UrlState {
  const archiveOpen = search.has('archive') || search.has('archived');
  const goal = nonEmpty(search.get('g'));
  const account = nonEmpty(search.get('a'));
  let selection: Selection = null;
  if (search.has('new')) selection = { kind: 'new', type: nonEmpty(search.get('type')) };
  else if (goal !== null) selection = { kind: 'goal', id: goal };
  else if (account !== null) selection = { kind: 'account', id: account, edit: search.has('edit') };
  return { selection, archiveOpen };
}

function keyOf(state: UrlState): string {
  const { selection } = state;
  const part =
    selection === null
      ? ''
      : selection.kind === 'account'
        ? `a:${selection.id}:${selection.edit ? 'edit' : ''}`
        : selection.kind === 'goal'
          ? `g:${selection.id}`
          : `new:${selection.type ?? ''}`;
  return `${part}|${state.archiveOpen ? 'archive' : ''}`;
}

/** The query of a state, in a fixed order: `?a=…&edit`, `?g=…`, `?new&type=…`, then `archive`. */
function queryOf(state: UrlState, rest: URLSearchParams): string {
  const parts: string[] = [];
  const { selection } = state;
  if (selection?.kind === 'account') {
    parts.push(`a=${encodeURIComponent(selection.id)}`);
    if (selection.edit) parts.push('edit');
  } else if (selection?.kind === 'goal') {
    parts.push(`g=${encodeURIComponent(selection.id)}`);
  } else if (selection?.kind === 'new') {
    parts.push('new');
    if (selection.type !== null) parts.push(`type=${encodeURIComponent(selection.type)}`);
  }
  if (state.archiveOpen) parts.push('archive');
  const others = rest.toString();
  if (others !== '') parts.push(others);
  return parts.join('&');
}

/**
 * The selection and the open «Archivio» of Conti, in client state (tRPC spec §04: a click sends no navigation).
 * The URL follows with `history.replaceState`, so a reload or a shared link opens the same card. A link to this
 * page while it is open (the palette, a search result) changes the URL: the state then follows the URL, as
 * `useCategoryFilter` of Statistics does.
 */
export function useAccountsUrl(): AccountsUrl {
  const searchParams = useSearchParams();
  const [state, setState] = useState<UrlState>(() => stateOf(searchParams));
  const seen = useRef(keyOf(stateOf(searchParams)));
  // An old link `?archived` is written again as `?archive` on the first render.
  const written = useRef(searchParams.has('archived') ? '' : seen.current);

  useEffect(() => {
    const fromUrl = stateOf(searchParams);
    const key = keyOf(fromUrl);
    if (key === seen.current) return;
    seen.current = key;
    written.current = key;
    setState(fromUrl);
  }, [searchParams]);

  useEffect(() => {
    const key = keyOf(state);
    if (written.current === key) return;
    const url = new URL(window.location.href);
    for (const name of OWN_PARAMS) url.searchParams.delete(name);
    const query = queryOf(state, url.searchParams);
    seen.current = key;
    written.current = key;
    window.history.replaceState(null, '', query === '' ? url.pathname : `${url.pathname}?${query}`);
  }, [state]);

  const select = useCallback((next: Selection, options?: { archiveOpen?: boolean }) => {
    setState((current) => ({
      selection: next,
      archiveOpen: options?.archiveOpen ?? current.archiveOpen,
    }));
  }, []);

  const setArchiveOpen = useCallback((open: boolean) => {
    setState((current) => ({ ...current, archiveOpen: open }));
  }, []);

  return useMemo(
    () => ({
      selection: state.selection,
      archiveOpen: state.archiveOpen,
      select,
      setArchiveOpen,
    }),
    [state, select, setArchiveOpen],
  );
}
