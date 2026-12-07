import { PrivacyOverlay } from '../../src/features/lock/PrivacyOverlay';
import { TagSheet } from '../../src/features/tags/TagSheet';

/** «Nuovo tag» (redesign 3.6). */
export default function NewTag() {
  return (
    <>
      <TagSheet tag={null} uses={0} spent={0} />
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}
