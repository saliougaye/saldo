/** `?edit=` of an editor of Preferenze that opens in place (redesign 3.6, B8). Any other value opens nothing. */
export type PreferencesEditor = 'currency' | 'timeZone';

/** Shared by the page (which sends the currencies only for their editor) and the island. */
export const editorOf = (value: string | null | undefined): PreferencesEditor | null =>
  value === 'currency' || value === 'timeZone' ? value : null;
