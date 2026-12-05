'use client';

import { isPlainClick } from '../../../src/features/admin/useUrlState';
import { Crumb } from '../../../src/ui/profile/Crumb';

/**
 * «‹ Account», «‹ Inviti» (redesign 3.6d): the kit's `Crumb`, whose plain click goes back in client state, with no
 * navigation, so the list gets the focus back. The link stays a link: a middle click opens the list in a new tab.
 * Enter on the link is a click too, so the keyboard takes the same path.
 */
export function InPlaceCrumb({
  href,
  label,
  onBack,
}: {
  href: string;
  label: string;
  onBack: () => void;
}) {
  return (
    <span
      onClickCapture={(event) => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        onBack();
      }}
    >
      <Crumb href={href} label={label} />
    </span>
  );
}
