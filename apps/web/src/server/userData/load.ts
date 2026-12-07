import type { Settings, UserData } from '@saldo/core';
import { cache } from 'react';
import { getDb } from '../db/client';
import { readUserData, readUserSettings } from './read';

/**
 * What pages and actions call (§17.1.2). `cache()` makes a layout and a page in the same request
 * share one load instead of reading all of the user's data twice; it lasts one request, so a write is
 * seen by the next one.
 */
export const loadUserData: (userId: string) => Promise<UserData> = cache((userId: string) =>
  readUserData(getDb(), userId),
);

/**
 * The settings row alone, `cache()`d for one request like `loadUserData`. The layout, the language and the
 * page frame need nothing else (spec 2026-12-07 §03).
 */
export const loadSettings: (userId: string) => Promise<Settings | null> = cache((userId: string) =>
  readUserSettings(getDb(), userId),
);
