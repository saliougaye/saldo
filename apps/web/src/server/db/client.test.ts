import type { Pool } from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';

type ClientModule = typeof import('./client');

/**
 * A fresh copy of `client.ts`, as a separate bundle of the Next build loads it. `next build` puts the
 * route handlers and the app pages in different chunks, and each chunk runs its own copy of the module.
 */
async function freshCopy(): Promise<ClientModule> {
  vi.resetModules();
  return import('./client');
}

function poolOf(client: ClientModule): Pool {
  return (client.getDb() as unknown as { $client: Pool }).$client;
}

afterEach(async () => {
  await (await import('./client')).closeDb();
});

describe('the database pool', () => {
  // Regression: the Next server had two pools of 10, one for the route handlers and one for the pages.
  // The e2e database refused the 17th connection, and `admin.accounts.list` failed with «Connection
  // terminated unexpectedly».
  it('is one pool per process, whichever copy of the module asks for it', async () => {
    const routes = await freshCopy();
    const pages = await freshCopy();
    expect(routes).not.toBe(pages);
    expect(pages.getDb()).toBe(routes.getDb());
    expect(poolOf(pages)).toBe(poolOf(routes));
  });

  it('gives every copy of the module the handle a test installs', async () => {
    const routes = await freshCopy();
    const pages = await freshCopy();
    const handle = {} as ReturnType<ClientModule['getDb']>;
    routes.setDatabaseForTests(handle);
    expect(pages.getDb()).toBe(handle);
    routes.setDatabaseForTests(null);
  });

  // An idle connection that fails (Postgres restarts, the network drops) makes the pool emit `error`.
  // Without a listener, Node throws it and the server process stops.
  it('survives an error on an idle connection', async () => {
    const pool = poolOf(await freshCopy());
    expect(() => pool.emit('error', new Error('terminating connection'))).not.toThrow();
  });
});
