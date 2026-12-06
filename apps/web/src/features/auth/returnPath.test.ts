import { describe, expect, it } from 'vitest';
import { returnPathParam, withReturnPath } from './returnPath';

describe('returnPathParam (SECURITY GUARD: open redirect after a sign-in, E5)', () => {
  it('keeps the path of an app page, with its query', () => {
    expect(returnPathParam('/transactions?account=a1')).toBe('/transactions?account=a1');
  });

  it('takes the first value of a repeated parameter', () => {
    expect(returnPathParam(['/stats', '/home'])).toBe('/stats');
  });

  it.each<[string, string | string[] | undefined]>([
    ['nothing', undefined],
    ['an absolute URL', 'https://evil.example/home'],
    ['a protocol-relative URL', '//evil.example/home'],
    ['a backslash after the slash', '/\\evil.example'],
    ['the sign-in page', '/login'],
    ['a foreign first value', ['https://evil.example', '/home']],
  ])('refuses %s, so the page goes to /home', (_label, value) => {
    expect(returnPathParam(value)).toBeNull();
  });
});

describe('withReturnPath', () => {
  it('is the bare path when there is no return path', () => {
    expect(withReturnPath('/register', null)).toBe('/register');
  });

  it('carries the return path, encoded', () => {
    expect(withReturnPath('/register', '/stats?p=2026-11-01')).toBe(
      '/register?next=%2Fstats%3Fp%3D2026-11-01',
    );
  });

  it('drops a return path that is not safe', () => {
    expect(withReturnPath('/login', '//evil.example')).toBe('/login');
  });
});
