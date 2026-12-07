import { useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { LoadingScreen } from '../../../src/components/LoadingScreen';
import { NotFoundScreen } from '../../../src/components/NotFoundScreen';
import { PrivacyOverlay } from '../../../src/features/lock/PrivacyOverlay';
import { TagSheet } from '../../../src/features/tags/TagSheet';
import { useTagList } from '../../../src/features/tags/useTagList';

/**
 * «Modifica tag» (redesign 3.6, F5). A missing or unknown id shows `NotFoundScreen` (a route param is lenient).
 * The row of `tagListView` carries the count that the rename, merge and delete notes read.
 */
export default function EditTag() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const { rows, loaded } = useTagList();
  const live = typeof id === 'string' ? rows.find((row) => row.tag.id === id) : undefined;
  // Kept once found: after «Unisci» or «Elimina» the tag leaves the list while the sheet goes.
  const last = useRef(live);
  if (live !== undefined) last.current = live;
  const shown = last.current;

  if (!loaded) {
    return (
      <>
        <LoadingScreen />
        <PrivacyOverlay />
      </>
    );
  }
  if (shown === undefined) return <NotFoundScreen />;
  return (
    <>
      <TagSheet tag={shown.tag} uses={shown.uses} spent={shown.spent} />
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}
