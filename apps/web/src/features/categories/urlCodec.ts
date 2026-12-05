/**
 * The URL states of the Profile pages that open a form in place (redesign 3.6). Not a client module: the server
 * page of Ricorrenti reads the same codec to prefetch the form that the island will mount.
 */

/** How one page reads its state from the URL and writes it back. Keep each codec a module constant. */
export interface UrlCodec<S> {
  /** The parameters that the page owns. The others (a period of another page) stay in the URL. */
  ownParams: readonly string[];
  stateOf: (search: URLSearchParams) => S;
  /** The query of `state`, after `rest`: the parameters that are not the page's own. */
  queryOf: (state: S, rest: URLSearchParams) => string;
}

/** A value of the URL: a short non-empty string, or nothing. A longer one is not a row of the app. */
export function paramOf(value: string | null): string | null {
  return value === null || value === '' || value.length > 100 ? null : value;
}

/** `rest` first, then the parts of the page's own state. */
export function joinQuery(rest: URLSearchParams, own: readonly string[]): string {
  const head = rest.toString();
  return [...(head === '' ? [] : [head]), ...own].join('&');
}
