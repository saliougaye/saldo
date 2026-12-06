import type { CurrencyCode } from '@saldo/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../../src/components/Card';
import { CurrencyChips } from '../../src/components/CurrencyChips';
import { Screen } from '../../src/components/Screen';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { Text } from '../../src/theme/Text';

/**
 * §6.29, import path: the currency, before the file. The preview needs it — a row in another
 * currency is an error (§11.3) — and amounts are read at its scale.
 */
export default function ImportCurrencyStep() {
  const { t } = useTranslation();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('importCurrency');
  const [currency, setCurrency] = useState<CurrencyCode>(draft.currency);

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-import-currency-continue"
          label={step.actionLabel}
          onPress={() => {
            // A plan read at another currency's scale no longer holds.
            setDraft(currency === draft.currency ? { currency } : { currency, importPlan: null });
            step.goNext();
          }}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.importCurrencyTitle')}
        body={t('onboarding.importCurrencyBody')}
      />
      <StepChunk>
        <Card>
          <Text size="footnote" color="textMuted">
            {t('onboarding.accountCurrency')}
          </Text>
          <CurrencyChips value={currency} onChange={setCurrency} />
        </Card>
      </StepChunk>
    </Screen>
  );
}
