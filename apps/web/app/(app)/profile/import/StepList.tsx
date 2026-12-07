import { Icon } from '../../../../src/ui/Icon';
import type { ImportEnv } from './ImportView';
import styles from './import.module.css';

export type ImportStep = 'file' | 'columns' | 'preview' | 'done';

const ORDER: readonly Exclude<ImportStep, 'done'>[] = ['file', 'columns', 'preview'];

/**
 * File → Colonne → Anteprima (mockup `.isteps`): three steps, a done one with ✓. The current step has
 * `aria-current="step"`. With `onStep`, a done step is a button that goes back to it (the form has no «‹»).
 */
export function StepList({
  env,
  current,
  onStep,
}: {
  env: ImportEnv;
  current: Exclude<ImportStep, 'done'>;
  onStep?: (step: Exclude<ImportStep, 'done'>) => void;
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
      {ORDER.map((step, index) => {
        const state = index < at ? 'done' : index === at ? 'current' : 'next';
        const mark = (
          <span className={styles.stepNumber} aria-hidden="true">
            {state === 'done' ? <Icon name="check" size={12} /> : index + 1}
          </span>
        );
        return (
          <li
            key={step}
            className={styles.step}
            data-state={state}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            {state === 'done' && onStep !== undefined ? (
              <button type="button" className={styles.stepButton} onClick={() => onStep(step)}>
                {mark}
                {labels[step]}
              </button>
            ) : (
              <>
                {mark}
                {labels[step]}
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}
