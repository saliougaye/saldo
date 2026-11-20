// apps/web/src/ui/form/DayStepper.tsx
import { Icon } from '../Icon';
import styles from './form.module.css';

/**
 * ‹ 30 › (mockup `.step2`): a day of the month for the card's close and charge days. It wraps from `max` to
 * `min` and back, as a day of the month does.
 */
export function DayStepper({
  value,
  onChange,
  min = 1,
  max = 31,
  decreaseLabel,
  increaseLabel,
  labelledBy,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  decreaseLabel: string;
  increaseLabel: string;
  /** The id of the field label, so the value is announced with it. */
  labelledBy?: string;
}) {
  const step = (by: number) => {
    const next = value + by;
    onChange(next < min ? max : next > max ? min : next);
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: two buttons and a value, not a fieldset of inputs.
    <div className={styles.stepper} role="group" aria-labelledby={labelledBy}>
      <button
        type="button"
        className={styles.iconButton}
        onClick={() => step(-1)}
        aria-label={decreaseLabel}
      >
        <Icon name="chevL" size={14} />
      </button>
      <output className={styles.stepperValue} aria-live="polite">
        {value}
      </output>
      <button
        type="button"
        className={styles.iconButton}
        onClick={() => step(1)}
        aria-label={increaseLabel}
      >
        <Icon name="chevR" size={14} />
      </button>
    </div>
  );
}
