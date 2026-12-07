// apps/web/src/ui/form/ChipGroup.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

export interface ChipOption<V extends string> {
  value: V;
  label: string;
  icon?: IconName;
  /** A colour token value (`var(--color-segments-0)`) or a hex from the user's data: tinted when chosen. */
  colour?: string;
}

/**
 * Chips (mockup `.chip`): «Addebitata su», «Entro», the goal presets. `selected` holds the chosen values;
 * `multiple` lets more than one be chosen. A chosen chip is inverted ink, or tinted when it has a colour
 * (the colour also draws a dot, unless the chip has an icon).
 */
export function ChipGroup<V extends string>({
  label,
  options,
  selected,
  onToggle,
}: {
  /** The group's accessible name: the text of the field label above it. */
  label: string;
  options: readonly ChipOption<V>[];
  selected: readonly V[];
  onToggle: (value: V) => void;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a group of toggle buttons, not a fieldset of inputs.
    <div className={styles.chips} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`${styles.chip} ${option.colour === undefined ? '' : styles.chipColour}`}
          style={
            option.colour === undefined
              ? undefined
              : ({ '--chip-colour': option.colour } as CSSProperties)
          }
          aria-pressed={selected.includes(option.value)}
          onClick={() => onToggle(option.value)}
        >
          {/* One marker per chip, as on the phone: the icon when there is one, else the colour dot. */}
          {option.colour === undefined || option.icon !== undefined ? null : (
            <span className={styles.dot} />
          )}
          {option.icon === undefined ? null : <Icon name={option.icon} size={14} />}
          {option.label}
        </button>
      ))}
    </div>
  );
}
