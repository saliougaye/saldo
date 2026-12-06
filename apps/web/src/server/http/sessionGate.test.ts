import { RETURN_PATH_PREFIXES } from '@saldo/core';
import { describe, expect, it } from 'vitest';
import { config } from '../../../proxy';
import { sessionGate } from './sessionGate';

const PUBLIC_URL = 'http://localhost:3000';

describe('sessionGate', () => {
  it('sends a visitor without a session cookie to /login, with the page as the return path', () => {
    const response = sessionGate(new Request(`${PUBLIC_URL}/home?p=2026-10-27`), PUBLIC_URL);
    expect(response?.status).toBe(307);
    expect(response?.headers.get('location')).toBe(
      `${PUBLIC_URL}/login?next=%2Fhome%3Fp%3D2026-10-27`,
    );
  });

  it('builds the redirect on PUBLIC_URL, not on the host of the request', () => {
    const response = sessionGate(new Request('http://10.0.0.7:3000/stats'), PUBLIC_URL);
    expect(response?.headers.get('location')).toBe(`${PUBLIC_URL}/login?next=%2Fstats`);
  });

  it('SECURITY GUARD: puts no return path that could leave the site', () => {
    for (const raw of [`${PUBLIC_URL}//evil.example/home`, `${PUBLIC_URL}/home//evil.example`]) {
      const response = sessionGate(new Request(raw), PUBLIC_URL);
      expect(response?.headers.get('location')).toBe(`${PUBLIC_URL}/login`);
    }
  });

  it('lets a request with a session cookie through', () => {
    const request = new Request(`${PUBLIC_URL}/home`, {
      headers: { cookie: 'better-auth.session_token=abc.def' },
    });
    expect(sessionGate(request, PUBLIC_URL)).toBeNull();
  });

  it('lets the secure cookie of an HTTPS deployment through', () => {
    const request = new Request('https://saldo.example/home', {
      headers: { cookie: '__Secure-better-auth.session_token=abc.def' },
    });
    expect(sessionGate(request, 'https://saldo.example')).toBeNull();
  });
});

describe('the proxy matcher', () => {
  // Next reads `config.matcher` at build time, so it must stay a literal list. This test keeps it equal to the
  // pages that a sign-in may return to (E5, 3.7a A8).
  it('guards exactly the pages of RETURN_PATH_PREFIXES', () => {
    expect(config.matcher).toEqual(RETURN_PATH_PREFIXES.map((prefix) => `${prefix}/:path*`));
  });
});
