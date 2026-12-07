import { brandMark } from '@saldo/ui';
import { Path, Svg } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

/**
 * The «S pari» mark (spec 2026-12-07-brand-s-pari.html), in the theme's text colour. Below 32 pt it
 * draws the small cut, whose «=» stays open. Decorative: the screen's title says «Saldo».
 */
export function BrandMark({ size }: { size: number }) {
  const theme = useTheme();
  return (
    <Svg
      width={size}
      height={size}
      viewBox={brandMark.viewBox}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={brandMark.paths[brandMark.cutFor(size)]} fill={theme.palette.text} />
    </Svg>
  );
}
