// apps/web/src/ui/form/SwitchRow.tsx
import styles from './form.module.css';

/** A bordered row with a title, a hint and a switch (mockup `.tglrow`): «Includi nel totale spendibile». */
export function SwitchRow({
  title,
  hint,
  checked,
  onChange,
}: {
  title: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={styles.switchRow}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.switchText}>
        <span className={styles.switchTitle}>{title}</span>
        {hint === undefined ? null : <span className={styles.switchHint}>{hint}</span>}
      </span>
      <span className={styles.toggle} aria-hidden="true" />
    </button>
  );
}
