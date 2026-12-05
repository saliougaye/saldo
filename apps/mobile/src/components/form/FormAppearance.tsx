// apps/mobile/src/components/form/FormAppearance.tsx
import { categoryColorNames, FORM_SWATCH_INDEXES, type IconName, withCurrent } from '@saldo/ui';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../theme/ThemeProvider';
import { AppearancePicker } from './AppearancePicker';

/**
 * «Colore e icona» of the account and goal sheets (D14): the eight swatches of `FORM_SWATCH_INDEXES` and the icons
 * of the form. A stored colour or icon outside the list shows as one more choice (`withCurrent`).
 */
export function FormAppearance({
  colorIndex,
  icon,
  icons,
  onChange,
}: {
  colorIndex: number;
  icon: IconName;
  icons: readonly IconName[];
  onChange: (look: { colorIndex: number; icon: IconName }) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const colours = withCurrent<number>(FORM_SWATCH_INDEXES, colorIndex).map((index) => ({
    value: String(index),
    hex: theme.categoryColor(index),
  }));
  const colourName = (value: string) => {
    const name = categoryColorNames[Number(value)];
    return name === undefined ? value : t(`colors.${name}`);
  };
  return (
    <AppearancePicker<string, IconName>
      colours={colours}
      colour={String(colorIndex)}
      onColour={(value) => onChange({ colorIndex: Number(value), icon })}
      icons={withCurrent<IconName>(icons, icon)}
      icon={icon}
      onIcon={(next) => onChange({ colorIndex, icon: next })}
      nameOf={(value) => (/^\d+$/.test(value) ? colourName(value) : value)}
    />
  );
}
