/** What Profilo → Budget shows: the list, «Nuovo budget» (with a suggestion's values), or one budget's form. */
export type BudgetsState =
  | { kind: 'list' }
  | { kind: 'new'; category: string | null; amount: string | null }
  | { kind: 'edit'; id: string };

/** The parameters this page reads. The others (a period of another page, for one) stay in the URL. */
export const OWN_PARAMS = ['new', 'category', 'amount', 'b'];

/** A value of the URL: a short non-empty string, or nothing. A longer one is not a row of the app. */
function paramOf(value: string | null): string | null {
  return value === null || value === '' || value.length > 100 ? null : value;
}

/** `?new` wins over `?b=`; an id that is not a budget opens the form's «not found». */
export function stateOf(search: URLSearchParams): BudgetsState {
  if (search.has('new')) {
    return {
      kind: 'new',
      category: paramOf(search.get('category')),
      amount: paramOf(search.get('amount')),
    };
  }
  const id = paramOf(search.get('b'));
  return id === null ? { kind: 'list' } : { kind: 'edit', id };
}

/** A string that changes when the state changes: the hook compares it with the URL. */
export function keyOf(state: BudgetsState): string {
  return queryOf(state, new URLSearchParams());
}

/** The query of `state`, after the parameters that are not this page's own. */
export function queryOf(state: BudgetsState, rest: URLSearchParams): string {
  const parts = rest.toString() === '' ? [] : [rest.toString()];
  if (state.kind === 'new') {
    parts.push('new');
    if (state.category !== null) parts.push(`category=${encodeURIComponent(state.category)}`);
    if (state.amount !== null) parts.push(`amount=${encodeURIComponent(state.amount)}`);
  } else if (state.kind === 'edit') {
    parts.push(`b=${encodeURIComponent(state.id)}`);
  }
  return parts.join('&');
}

/**
 * The input of `budgets.form` for a form state. The page prefetches with it and the island reads with it, so both
 * build the same query key.
 */
export function formInput(state: Exclude<BudgetsState, { kind: 'list' }>): {
  id: string | null;
  category?: string;
  amount?: string;
} {
  if (state.kind === 'edit') return { id: state.id };
  return {
    id: null,
    ...(state.category === null ? {} : { category: state.category }),
    ...(state.amount === null ? {} : { amount: state.amount }),
  };
}
