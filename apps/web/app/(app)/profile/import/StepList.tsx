import type { ImportEnv } from './ImportView';
import styles from './import.module.css';

export type ImportStep = 'file' | 'columns' | 'preview' | 'done';

const ORDER: readonly Exclude<ImportStep, 'done'>[] = ['file', 'columns', 'preview'];

/** File → Colonne → Anteprima → Importa (mockup `.isteps`). The current step has `aria-current="step"`. */
export function StepList({
  env,
  current,
}: {
  env: ImportEnv;
  current: Exclude<ImportStep, 'done'>;
}) {
  const { t } = env;
  const labels = {
    file: t('csvImport.stepFile'),
    columns: t('csvImport.columns'),
    preview: t('csvImport.preview'),
  };
  const at = ORDER.indexOf(current);
  return (
    <ol className={styles.steps}>
      {ORDER.map((step, index) => (
        <li
          key={step}
          className={styles.step}
          data-state={index < at ? 'done' : index === at ? 'current' : 'next'}
          aria-current={index === at ? 'step' : undefined}
        >
          <span className={styles.stepNumber} aria-hidden="true">
            {index + 1}
          </span>
          {labels[step]}
        </li>
      ))}
      <li className={styles.step} data-state="next">
        <span className={styles.stepNumber} aria-hidden="true">
          {ORDER.length + 1}
        </span>
        {t('io.importSection')}
      </li>
    </ol>
  );
}
