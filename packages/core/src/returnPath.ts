/**
 * The app pages that a sign-in can return to (redesign 3.7, E5, A8). The same list as the matcher of
 * `apps/web/proxy.ts`: the proxy adds `?next=` only on these paths, and a test of the web app keeps the two equal.
 */
export const RETURN_PATH_PREFIXES = [
  '/home',
  '/transactions',
  '/stats',
  '/accounts',
  '/budgets',
  '/profile',
  '/admin',
] as const;

export const RETURN_PATH_MAX_LENGTH = 512;

/**
 * A backslash, an ASCII control character or a space. Browsers read `\` as `/` and drop tabs and new lines, so
 * `/\evil.example` and `/<tab>/evil.example` leave the site.
 */
function hasUnsafeCharacter(value: string): boolean {
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code <= 0x20 || code === 0x7f || char === '\\') return true;
  }
  return false;
}

/**
 * An encoded dot, slash or backslash (review 3.7, finding 2). A browser reads `%2e` as `.`, so `/home/%2e%2e/setup`
 * opens `/setup`. No app path needs one, so the path part refuses all three. The query keeps them.
 */
const ENCODED_PATH_CHARACTER = /%(2e|2f|5c)/i;

/**
 * The `?next=` value that `/login` and `/register` may follow after a sign-in, or null (E5, A8). Only a path of
 * this site under an app page passes: no scheme, no `//`, no `.` or `..` segment, no encoded dot, slash or
 * backslash. Null means «go to `/home`». The query and the hash stay as they are.
 */
export function safeReturnPath(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > RETURN_PATH_MAX_LENGTH) {
    return null;
  }
  if (!raw.startsWith('/') || hasUnsafeCharacter(raw)) return null;
  const queryAt = raw.search(/[?#]/);
  const path = queryAt < 0 ? raw : raw.slice(0, queryAt);
  if (path.includes('//') || ENCODED_PATH_CHARACTER.test(path)) return null;
  if (path.split('/').some((segment) => segment === '.' || segment === '..')) return null;
  const underApp = RETURN_PATH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
  return underApp ? raw : null;
}
