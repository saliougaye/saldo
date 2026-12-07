import { brandMark } from '@saldo/ui';

/**
 * The «S pari» mark (spec 2026-12-07-brand-s-pari.html) in `currentColor`. Below 32 px it draws the
 * small cut, whose «=» stays open. Decorative: «Saldo» is always written beside it.
 */
export function BrandMark({ size, className }: { size: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox={brandMark.viewBox}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d={brandMark.paths[brandMark.cutFor(size)]} />
    </svg>
  );
}
