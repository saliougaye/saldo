'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useState } from 'react';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import type { SettingInput, SettingWriteError } from '../../../../src/server/write/settings';

/**
 * The settings that the layouts read: the root layout sets `lang` and `data-theme`, and the app layout gives the
 * page frame its seed (spec 2026-12-07 §03). A save of one of them reads the layouts again.
 */
const LAYOUT_KEYS: ReadonlySet<SettingInput['key']> = new Set([
  'language',
  'theme',
  'currency',
  'periodKind',
  'cycleStartDay',
  'timeZone',
]);

/** `web.preferences.error_<error>` for every reason the save can give, and a failure without one. */
export type SettingErrors = Record<SettingWriteError | 'unexpected', string>;

/** The errors of the page, once for every control of Preferenze. */
export const SettingErrorsContext = createContext<SettingErrors | null>(null);

/**
 * Save on tap, as the phone (B7). The choice shows at once; the write follows. A refused save says why and the
 * control goes back to the stored value. A setting that a layout reads refreshes the page after the save.
 */
export function useSaveSetting<T>(value: T) {
  const errors = useContext(SettingErrorsContext);
  if (errors === null) throw new Error('useSaveSetting needs SettingErrorsContext');
  const trpc = useTRPC();
  const invalidate = useProfileInvalidation();
  const router = useRouter();
  const mutation = useMutation(trpc.profile.preferences.save.mutationOptions());
  // The choice made here, held against the value it replaced: once the server sends another value, the
  // override no longer applies.
  const [override, setOverride] = useState<{ from: T; to: T } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = override !== null && Object.is(override.from, value) ? override.to : value;

  const save = (input: SettingInput, next: T, onSaved?: () => void) => {
    setError(null);
    setOverride({ from: value, to: next });
    mutation.mutate(input, {
      onSuccess: async () => {
        onSaved?.();
        await invalidate.preferences();
        if (LAYOUT_KEYS.has(input.key)) router.refresh();
      },
      onError: (failure) => {
        setOverride(null);
        const reason = reasonOf(failure);
        setError(
          reason === 'invalid' || reason === 'notFound' || reason === 'conflict'
            ? errors[reason]
            : errors.unexpected,
        );
      },
    });
  };

  return { shown, error, pending: mutation.isPending, save, clearError: () => setError(null) };
}
