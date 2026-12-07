// The «S pari» mark (spec 2026-12-07-brand-s-pari.html). Every app, the site and the icon script draw
// it from here. Renderer-agnostic: plain values only. Kept free of imports and TypeScript-only
// syntax, so `apps/site/scripts/brand-assets.mjs` can import it straight from Node.

export type BrandCut = 'regular' | 'small';

/** The two cuts on a 64 × 64 grid. Each path is the two hooks; they meet on the axis in an «=». */
const paths: Record<BrandCut, string> = {
  regular:
    'M41.49 7.5A16 14 0 1 0 29 30.25H51V25.25H29A6.5 7.5 0 1 1 34.56 13.86Z' +
    'M22.51 56.5A16 14 0 1 0 35 33.75H13V38.75H35A6.5 7.5 0 1 1 29.44 50.14Z',
  // A wider gap: at 16 px the regular gap closes and the «=» turns into a grey line.
  small:
    'M39.91 7.16A16 12.5 0 1 0 28 28H52V23.5H28A7 6.25 0 1 1 33.51 13.39Z' +
    'M24.09 56.84A16 12.5 0 1 0 36 36H12V40.5H36A7 6.25 0 1 1 30.49 50.61Z',
};

/** Below this size (px or pt) the small cut replaces the regular one. */
const SMALL_BELOW = 32;

export const brandMark = {
  viewBox: '0 0 64 64',
  paths,
  /** The cut to draw at `size` px (web) or pt (phone). */
  cutFor(size: number): BrandCut {
    return size < SMALL_BELOW ? 'small' : 'regular';
  },
  /**
   * The app icons cannot follow the theme, so their colours are fixed: `palettes.light.text` on
   * `palettes.light.surface`, and `palettes.dark.text` on `palettes.dark.bg`.
   */
  icon: {
    light: { mark: '#171717', background: '#FAFAF9' },
    dark: { mark: '#EDEDED', background: '#0A0A0A' },
  },
} as const;
