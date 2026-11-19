import { describe, expect, it } from 'vitest';
import { sessionGate } from './sessionGate';

const PUBLIC_URL = 'http://localhost:3000';

describe('sessionGate', () => {
  it('sends a visitor without a session cookie to /login', () => {
    const response = sessionGate(new Request(`${PUBLIC_URL}/home?p=2026-10-27`), PUBLIC_URL);
    expect(response?.status).toBe(307);
    expect(response?.headers.get('location')).toBe(`${PUBLIC_URL}/login`);
  });

  it('builds the redirect on PUBLIC_URL, not on the host of the request', () => {
    const response = sessionGate(new Request('http://10.0.0.7:3000/stats'), PUBLIC_URL);
    expect(response?.headers.get('location')).toBe(`${PUBLIC_URL}/login`);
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
