/** How a page state lives in the URL (M2). `own` names the parameters that the page reads; the others stay. */
export interface UrlCodec<S> {
  own: readonly string[];
  read: (search: URLSearchParams) => S;
  /** The query of the state, without `?`; empty for the plain page. */
  write: (state: S) => string;
}

export const ACCOUNTS_PATH = '/admin/accounts';
export const INVITES_PATH = '/admin/invites';

export type AccountsState = { kind: 'list' } | { kind: 'detail'; id: string };
export type InvitesState = { kind: 'list' } | { kind: 'new' };

/** A value of the URL: a short non-empty string, or nothing. A bad value shows the list (lenient, M2). */
function idParam(value: string | null): string | null {
  return value === null || value === '' || value.length > 100 ? null : value;
}

/** Account: `?u=<id>` opens that account in place. */
export const accountsCodec: UrlCodec<AccountsState> = {
  own: ['u'],
  read(search) {
    const id = idParam(search.get('u'));
    return id === null ? { kind: 'list' } : { kind: 'detail', id };
  },
  write(state) {
    return state.kind === 'detail' ? `u=${encodeURIComponent(state.id)}` : '';
  },
};

/** Inviti: `?new` opens «Nuovo invito» in place. */
export const invitesCodec: UrlCodec<InvitesState> = {
  own: ['new'],
  read(search) {
    return search.has('new') ? { kind: 'new' } : { kind: 'list' };
  },
  write(state) {
    return state.kind === 'new' ? 'new' : '';
  },
};

export const SETTINGS_PATH = '/admin/settings';

export type SettingsState = { kind: 'all' } | { kind: 'smtp' };

/**
 * Impostazioni: `?edit=smtp` shows the mail card alone, with «‹ Impostazioni». The setup wizard links there, and so
 * does the e2e helper `configureSmtp`. Any other `edit` value shows the three cards.
 */
export const settingsCodec: UrlCodec<SettingsState> = {
  own: ['edit'],
  read(search) {
    return search.get('edit') === 'smtp' ? { kind: 'smtp' } : { kind: 'all' };
  },
  write(state) {
    return state.kind === 'smtp' ? 'edit=smtp' : '';
  },
};

/** A page's `searchParams` as `URLSearchParams`, the first value of a repeated parameter. */
export function searchOf(params: Record<string, string | string[] | undefined>): URLSearchParams {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) search.set(name, first);
  }
  return search;
}
