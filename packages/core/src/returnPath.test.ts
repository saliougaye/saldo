import { describe, expect, it } from 'vitest';
import { RETURN_PATH_MAX_LENGTH, safeReturnPath } from './returnPath';

describe('safeReturnPath', () => {
  it.each([
    '/home',
    '/transactions?account=a1&q=caff%C3%A8',
    '/profile/passkeys#list',
    '/admin/invites',
    '/stats?period=2026-11-01',
    '/transactions?ref=https://example.com',
  ])('accepts the app path %s', (path) => {
    expect(safeReturnPath(path)).toBe(path);
  });

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['an empty string', ''],
    ['a path without the first slash', 'home'],
    ['an absolute URL', 'https://evil.example/home'],
    ['a scheme', 'javascript:alert(1)'],
    ['a protocol-relative URL', '//evil.example/home'],
    ['a backslash after the slash', '/\\evil.example'],
    ['a tab that a browser drops', '/\t/evil.example'],
    ['a new line', '/home\n'],
    ['a space', '/home /x'],
    ['the sign-in page', '/login'],
    ['the register page', '/register?invite=X'],
    ['the setup page', '/setup'],
    ['an API path', '/api/trpc/home.remaining'],
    ['a longer word with an app prefix', '/homework'],
    ['a dot-dot segment', '/home/../login'],
    ['a dot segment', '/home/./x'],
    ['a double slash inside the path', '/home//evil.example'],
  ])('refuses %s', (_label, raw) => {
    expect(safeReturnPath(raw)).toBeNull();
  });

  it('refuses a path longer than the limit', () => {
    expect(safeReturnPath(`/home?q=${'a'.repeat(RETURN_PATH_MAX_LENGTH)}`)).toBeNull();
  });
});
