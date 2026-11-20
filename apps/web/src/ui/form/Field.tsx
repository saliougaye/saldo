// apps/web/src/ui/form/Field.tsx
import { type InputHTMLAttributes, type ReactNode, useId } from 'react';
import styles from './form.module.css';

/**
 * A label over a control (mockup `.field`). `children` receives the id to put on the control, so the label
 * names it. `aside` sits after the label, muted («facoltativo, dai soldi liberi del conto»).
 */
export function Field({
  label,
  aside,
  children,
}: {
  label: string;
  aside?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
        {aside === undefined ? null : <span>{aside}</span>}
      </label>
      {children(id)}
    </div>
  );
}

/** The text control of the forms (mockup `.tin`). */
export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={styles.input} />;
}
