import { joinQuery, paramOf, type UrlCodec } from '../categories/useInPlaceUrl';

/** What Profilo → Ricorrenti shows (A16, C14). */
export type RecurrencesState = { kind: 'list' } | { kind: 'edit'; id: string };

export const recurrencesUrl: UrlCodec<RecurrencesState> = {
  ownParams: ['r'],
  stateOf: (search) => {
    const id = paramOf(search.get('r'));
    return id === null ? { kind: 'list' } : { kind: 'edit', id };
  },
  queryOf: (state, rest) =>
    joinQuery(rest, state.kind === 'edit' ? [`r=${encodeURIComponent(state.id)}`] : []),
};
