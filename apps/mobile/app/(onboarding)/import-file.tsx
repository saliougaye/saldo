import { useTranslation } from 'react-i18next';
import { Screen } from '../../src/components/Screen';
import { ImportWizard } from '../../src/features/import/ImportWizard';
import { StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';

/**
 * §6.29, import path: the §11.3 wizard of 3.6g, kept in the draft instead of written. One dot for File, Colonne and
 * Anteprima (redesign 3.7, A1); the wizard shows those three itself (D11).
 */
export default function ImportFileStep() {
  const { t } = useTranslation();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('importFile');

  return (
    <Screen>
      <StepHeader
        step={step.position}
        title={t('onboarding.importFileTitle')}
        body={t('onboarding.importFileBody')}
      />
      <StepChunk>
        <ImportWizard
          currency={draft.currency}
          steps
          // Nothing exists yet: every account, category and tag in the file is new.
          context={() => ({
            accounts: [],
            categories: [],
            tags: [],
            existingFingerprints: new Set(),
          })}
          confirmLabel={() => step.actionLabel}
          onConfirm={(importPlan) => {
            setDraft({ importPlan });
            step.goNext();
          }}
        />
      </StepChunk>
    </Screen>
  );
}
