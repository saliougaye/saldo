// apps/web/src/ui/form/AppearancePicker.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

/**
 * «Colore e icona» (mockup `.swrow`): the colour dots, a thin separator, then the icon tiles. Two radio
 * groups on one line. `colours` are CSS colour values (the palette segments).
 */
export function AppearancePicker<C extends string, I extends IconName>({
  colours,
  colour,
  onColour,
  icons,
  icon,
  onIcon,
  colourLabel,
  iconLabel,
  nameOf,
}: {
  colours: readonly { value: C; css: string }[];
  colour: C;
  onColour: (value: C) => void;
  icons: readonly I[];
  icon: I;
  onIcon: (value: I) => void;
  colourLabel: string;
  iconLabel: string;
  /** The accessible name of a colour or an icon. */
  nameOf: (value: C | I) => string;
}) {
  return (
    <div className={styles.swatches}>
      <div className={styles.swatches} role="radiogroup" aria-label={colourLabel}>
        {colours.map((option) => (
          // biome-ignore lint/a11y/useSemanticElements: a styled button in a radiogroup, not a native radio input.
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === colour}
            aria-label={nameOf(option.value)}
            className={styles.swatch}
            style={{ '--chip-colour': option.css } as CSSProperties}
            onClick={() => onColour(option.value)}
          />
        ))}
      </div>
      <span className={styles.separator} aria-hidden="true" />
      <div className={styles.swatches} role="radiogroup" aria-label={iconLabel}>
        {icons.map((name) => (
          // biome-ignore lint/a11y/useSemanticElements: a styled button in a radiogroup, not a native radio input.
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={name === icon}
            aria-label={nameOf(name)}
            className={styles.iconPick}
            onClick={() => onIcon(name)}
          >
            <Icon name={name} size={16} />
          </button>
        ))}
      </div>
    </div>
  );
}
