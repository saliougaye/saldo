import { ACCOUNT_TYPES, GOAL_PRESET_KEYS } from '@saldo/core';

/** What the right card shows. */
export type Selection =
  | { kind: 'account'; id: string; view: 'detail' | 'edit' | 'tx' }
  | { kind: 'goal'; id: string; view: 'detail' | 'edit' | 'spend' }
  | { kind: 'new'; type: string | null }
  | { kind: 'newGoal'; preset: string | null }
  | null;

export interface UrlState {
  selection: Selection;
  archiveOpen: boolean;
}

/** The parameters this page reads. The others (a period of another page, for one) stay in the URL. */
export const OWN_PARAMS = [
  'a',
  'g',
  'new',
  'type',
  'edit',
  'tx',
  'spend',
  'newGoal',
  'preset',
  'archive',
  'archived',
];

/** An id of the URL: a short non-empty string, or nothing. A longer one is not a row of the app. */
function idOf(value: string | null): string | null {
  return value === null || value === '' || value.length > 100 ? null : value;
}

function oneOf(value: string | null, values: readonly string[]): string | null {
  return value !== null && values.includes(value) ? value : null;
}

/**
 * The URL is user input (3.4 review, fix 2): `?new` wins, then `?newGoal`, then `?g=` over `?a=`; `edit` wins over
 * `tx` and `spend`. A bad value is ignored: an unknown type or preset opens the form without it.
 */
export function stateOf(search: URLSearchParams): UrlState {
  const archiveOpen = search.has('archive') || search.has('archived');
  const goal = idOf(search.get('g'));
  const account = idOf(search.get('a'));
  let selection: Selection = null;
  if (search.has('new'))
    selection = { kind: 'new', type: oneOf(search.get('type'), ACCOUNT_TYPES) };
  else if (search.has('newGoal')) {
    selection = { kind: 'newGoal', preset: oneOf(search.get('preset'), GOAL_PRESET_KEYS) };
  } else if (goal !== null) {
    selection = {
      kind: 'goal',
      id: goal,
      view: search.has('edit') ? 'edit' : search.has('spend') ? 'spend' : 'detail',
    };
  } else if (account !== null) {
    selection = {
      kind: 'account',
      id: account,
      view: search.has('edit') ? 'edit' : search.has('tx') ? 'tx' : 'detail',
    };
  }
  return { selection, archiveOpen };
}

/** One string for each state: the hook compares the URL and the state with it. */
export function keyOf(state: UrlState): string {
  return queryOf(state, new URLSearchParams());
}

/** The query of a state, in a fixed order, then `archive`, then the other parameters. */
export function queryOf(state: UrlState, rest: URLSearchParams): string {
  const parts: string[] = [];
  const { selection } = state;
  if (selection?.kind === 'account') {
    parts.push(`a=${encodeURIComponent(selection.id)}`);
    if (selection.view !== 'detail') parts.push(selection.view);
  } else if (selection?.kind === 'goal') {
    parts.push(`g=${encodeURIComponent(selection.id)}`);
    if (selection.view !== 'detail') parts.push(selection.view);
  } else if (selection?.kind === 'new') {
    parts.push('new');
    if (selection.type !== null) parts.push(`type=${encodeURIComponent(selection.type)}`);
  } else if (selection?.kind === 'newGoal') {
    parts.push('newGoal');
    if (selection.preset !== null) parts.push(`preset=${encodeURIComponent(selection.preset)}`);
  }
  if (state.archiveOpen) parts.push('archive');
  const others = rest.toString();
  if (others !== '') parts.push(others);
  return parts.join('&');
}

/**
 * The input of `transactions.form` for «Nuova transazione» of an account. `from` alone opens a transfer: an expense
 * names its kind. The page prefetches with it and the card reads with it, so both build the same query key.
 */
export function accountTxInput(accountId: string) {
  return { id: null, prefill: { from: accountId, kind: 'expense' } };
}

/** The input of `transactions.form` for «Li ho spesi»: the goal's whole balance, from the goal. */
export function goalSpendInput(goal: { id: string; name: string; saved: number }) {
  return {
    id: null,
    prefill: { closeGoal: goal.id, amount: String(goal.saved), description: goal.name },
  };
}
