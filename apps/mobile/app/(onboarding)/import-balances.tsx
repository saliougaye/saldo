import { getCurrency, importedBalances, minorToAmountBuffer, todayLocal } from '@saldo/core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountInput } from '../../src/components/AmountInput';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * §6.29, import path: today's balance of every imported account. Each field starts at what the
 * history adds up to, so «Continua» untouched keeps the file as the whole story; a different number
 * becomes the opening balance that reaches it (§6.22), written by «Inizia» on the permissions step.
 * The fields stay readable in hidden mode, as every amount field does (redesign 3.7, D4).
 */
export default function ImportBalancesStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('importBalances');
  const plan = draft.importPlan;
  const { minorDigits } = getCurrency(draft.currency);
  const today = useMemo(() => todayLocal(), []);
  const imported = useMemo(
    () => (plan === null ? new Map<string, number>() : importedBalances(plan, today)),
    [plan, today],
  );
  const [buffers, setBuffers] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      [...imported].map(([name, balance]) => [name, minorToAmountBuffer(balance, minorDigits)]),
    ),
  );
  // The keypad stays up on this step, so its tall key is what continues the flow (§5.1).
  const goOn = () => {
    setDraft({ importBalanceBuffers: buffers });
    step.goNext();
  };

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-import-balances-continue"
          label={step.actionLabel}
          disabled={plan === null}
          onPress={goOn}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.importBalancesTitle')}
        body={t('onboarding.importBalancesBody')}
      />

      <StepChunk>
        <View style={{ gap: theme.layout.cardGap }}>
          {[...imported.keys()].map((name) => (
            <Card key={name}>
              <Text size="footnote" color="textMuted">
                {name}
              </Text>
              <View style={{ marginTop: 6 }}>
                <AmountInput
                  buffer={buffers[name] ?? ''}
                  onChange={(buffer) => setBuffers((current) => ({ ...current, [name]: buffer }))}
                  currency={draft.currency}
                  locale={locale}
                  label={name}
                  doneLabel={t('common.done')}
                  allowNegative
                  negativeLabel={t('common.negative')}
                  keypadPinned
                  keypadActionLabel={step.actionLabel}
                  onKeypadAction={goOn}
                />
              </View>
            </Card>
          ))}
        </View>
      </StepChunk>
    </Screen>
  );
}
