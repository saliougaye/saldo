'use client';

import { useIsMutating, useMutationState, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import styles from './SaveStatus.module.css';

export interface SaveStatusStrings {
  saving: string;
  saved: string;
  notSaved: string;
  retry: string;
}

const SAVED_FOR_MS = 3_000;

/**
 * Spec §05: the one status in a page head. «Saving…» while a mutation is in flight, «Saved.» for
 * three seconds after the last one worked, «Not saved» with «Try again» after the last one failed,
 * until the next write. «Try again» runs the failed mutation again with the same variables.
 */
export function SaveStatus({ strings }: { strings: SaveStatusStrings }) {
  const inFlight = useIsMutating();
  const queryClient = useQueryClient();
  const last = useMutationState({
    select: (mutation) => ({ status: mutation.state.status, at: mutation.state.submittedAt }),
  }).at(-1);
  const [showSaved, setShowSaved] = useState(false);

  const lastStatus = last?.status;
  const lastAt = last?.at;
  useEffect(() => {
    // `lastAt` restarts the three seconds when a second write works right after the first.
    if (lastStatus !== 'success' || lastAt === undefined) return;
    setShowSaved(true);
    const timer = setTimeout(() => setShowSaved(false), SAVED_FOR_MS);
    return () => clearTimeout(timer);
  }, [lastStatus, lastAt]);

  const retry = () => {
    const failed = queryClient
      .getMutationCache()
      .getAll()
      .filter((mutation) => mutation.state.status === 'error')
      .at(-1);
    if (failed === undefined) return;
    void failed.execute(failed.state.variables).catch(() => undefined);
  };

  let content: ReactNode = null;
  if (inFlight > 0) content = strings.saving;
  else if (last?.status === 'error')
    content = (
      <>
        {strings.notSaved}
        {' · '}
        <button type="button" className={styles.retry} onClick={retry}>
          {strings.retry}
        </button>
      </>
    );
  else if (showSaved) content = strings.saved;

  return (
    <output className={styles.status} aria-live="polite">
      {content}
    </output>
  );
}
