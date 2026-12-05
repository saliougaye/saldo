import type { Recurrence } from '@saldo/core';
import { useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { DetailSkeleton } from '../../src/components/DetailSkeleton';
import { NotFoundScreen } from '../../src/components/NotFoundScreen';
import { useDelayed } from '../../src/components/useDelayed';
import { useRecurrenceQuery } from '../../src/db/hooks';
import { PrivacyOverlay } from '../../src/features/lock/PrivacyOverlay';
import { RecurrenceEditSheet } from '../../src/features/recurrences/RecurrenceEditSheet';

/**
 * The recurrence, as the edit sheet (redesign 3.6, D14; §6.34). A modal route (plan 3.6f, F1). A bad or unknown id
 * shows the not-found screen.
 */
export default function RecurrenceRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { recurrence, loaded } = useRecurrenceQuery(typeof id === 'string' ? id : '');
  const slow = useDelayed(!loaded);
  // The sheet edits the series as it opened. A save or a stop changes the stored row while the sheet closes: read
  // live, the closing sheet would flip to read-only, or to «not found» after a stop that deleted the series.
  const opened = useRef<Recurrence | null | undefined>(undefined);
  if (loaded && opened.current === undefined) opened.current = recurrence;
  const shown = opened.current;

  const body = () => {
    if (shown === undefined) return <DetailSkeleton show={slow} />;
    if (shown === null) return <NotFoundScreen />;
    return <RecurrenceEditSheet recurrence={shown} />;
  };

  return (
    <>
      {body()}
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}
