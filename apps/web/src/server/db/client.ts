import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from '../env';
import { log } from '../log';
import { schema } from './schema';
import type { ServerDatabase } from './types';

interface DatabaseHolder {
  pool: Pool | null;
  database: ServerDatabase | null;
}

/**
 * The handle lives on `globalThis`, not in this module. `next build` puts the route handlers and the
 * app pages in different chunks, and each chunk runs its own copy of this module: with module state,
 * one server process had two pools of 10 connections.
 */
const store = globalThis as typeof globalThis & { saldoDatabase?: DatabaseHolder };

function holder(): DatabaseHolder {
  store.saldoDatabase ??= { pool: null, database: null };
  return store.saldoDatabase;
}

/**
 * One pool per process, created on first use. Route handlers call this; a test that goes through a
 * route handler instead installs a PGlite handle with `setDatabaseForTests`.
 */
export function getDb(): ServerDatabase {
  const current = holder();
  if (current.database === null) {
    const pool = new Pool({ connectionString: env().databaseUrl, max: 10 });
    // An idle connection that fails (Postgres restarts, the network drops) makes the pool emit
    // `error`. Without a listener Node throws it and the server stops. The pool drops that
    // connection by itself and opens a new one on the next query.
    pool.on('error', (error) => {
      log('db', 'idle connection failed', { error: error.message });
    });
    current.pool = pool;
    current.database = drizzle(pool, { schema });
  }
  return current.database;
}

export function setDatabaseForTests(handle: ServerDatabase | null): void {
  holder().database = handle;
}

export async function closeDb(): Promise<void> {
  const current = holder();
  await current.pool?.end();
  current.pool = null;
  current.database = null;
}
