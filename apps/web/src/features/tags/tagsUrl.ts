import { joinQuery, paramOf, type UrlCodec } from '../categories/useInPlaceUrl';

/** What Profilo → Tag shows (C14). */
export type TagsState = { kind: 'list' } | { kind: 'new' } | { kind: 'edit'; id: string };

export const tagsUrl: UrlCodec<TagsState> = {
  ownParams: ['new', 'tag'],
  stateOf: (search) => {
    if (search.has('new')) return { kind: 'new' };
    const id = paramOf(search.get('tag'));
    return id === null ? { kind: 'list' } : { kind: 'edit', id };
  },
  queryOf: (state, rest) => {
    if (state.kind === 'new') return joinQuery(rest, ['new']);
    if (state.kind === 'edit') return joinQuery(rest, [`tag=${encodeURIComponent(state.id)}`]);
    return joinQuery(rest, []);
  },
};
