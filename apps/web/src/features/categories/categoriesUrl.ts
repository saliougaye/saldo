import { joinQuery, paramOf, type UrlCodec } from './useInPlaceUrl';

/** What Profilo → Categorie shows (C13, C14). */
export type CategoriesState =
  | { kind: 'list' }
  | { kind: 'archived' }
  | { kind: 'new'; direction: 'expense' | 'income' }
  | { kind: 'edit'; id: string };

/** `?new` wins over `?c=`, and `?c=` over `?archived`. `d` is the old direction switch: it is dropped. */
export const categoriesUrl: UrlCodec<CategoriesState> = {
  ownParams: ['new', 'c', 'archived', 'd'],
  stateOf: (search) => {
    if (search.has('new')) {
      return { kind: 'new', direction: search.get('new') === 'income' ? 'income' : 'expense' };
    }
    const id = paramOf(search.get('c'));
    if (id !== null) return { kind: 'edit', id };
    return search.has('archived') ? { kind: 'archived' } : { kind: 'list' };
  },
  queryOf: (state, rest) => {
    if (state.kind === 'new') return joinQuery(rest, [`new=${state.direction}`]);
    if (state.kind === 'edit') return joinQuery(rest, [`c=${encodeURIComponent(state.id)}`]);
    if (state.kind === 'archived') return joinQuery(rest, ['archived']);
    return joinQuery(rest, []);
  },
};
