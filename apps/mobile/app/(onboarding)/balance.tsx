import { balanceBufferForCurrency, type CurrencyCode } from '@saldo/core';
import { currencyName } from '@saldo/i18n';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { AmountInput } from '../../src/components/AmountInput';
import { CurrencySheet } from '../../src/components/CurrencySheet';
import { Screen } from '../../src/components/Screen';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Text } from '../../src/theme/Text';

/**
 * §6.29: the current balance, on its own so the amount gets the whole screen. The currency is one line under it,
 * «Valuta: Euro · EUR Cambia», as the mockup draws it (redesign 3.7, D10). The typed amount stays readable in
 * hidden mode, as every amount field does (D4).
 */
export default function BalanceStep() {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('balance');
  const [buffer, setBuffer] = useState(draft.balanceBuffer);
  const [currency, setCurrency] = useState<CurrencyCode>(draft.currency);
  const [pickingCurrency, setPickingCurrency] = useState(false);
  const name = currencyName(currency, locale);

  // Review 3.7, finding 1: «12.50» in EUR, then JPY, must not store ¥12 while the field shows «12,50». The buffer
  // keeps only the decimals of the new currency, as the web does.
  const changeCurrency = (next: CurrencyCode) => {
    setCurrency(next);
    setBuffer((current) => balanceBufferForCurrency(current, next));
  };

  // The keypad stays up on this step, so its tall key is what continues the flow (§5.1).
  const goOn = () => {
    setDraft({ balanceBuffer: buffer, currency });
    step.goNext();
  };

  return (
    <Screen
      footer={
        <StepFooter testID="onboarding-balance-continue" label={step.actionLabel} onPress={goOn} />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.balanceTitle')}
        body={t('onboarding.balanceBody')}
      />
      <StepChunk>
        <AmountInput
          testID="onboarding-balance-amount"
          buffer={buffer}
          onChange={setBuffer}
          currency={currency}
          locale={locale}
          autoFocus
          label={t('onboarding.accountBalance')}
          doneLabel={t('common.done')}
          allowNegative
          negativeLabel={t('common.negative')}
          keypadPinned
          keypadActionLabel={step.actionLabel}
          onKeypadAction={goOn}
        />
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            marginTop: 10,
          }}
        >
          <Text size="footnote" color="textMuted">
            {t('onboarding.currencyLine', { name, code: currency })}
          </Text>
          <Pressable
            testID="onboarding-balance-currency"
            accessibilityRole="button"
            accessibilityLabel={`${t('onboarding.accountCurrency')}: ${name}`}
            hitSlop={12}
            onPress={() => setPickingCurrency(true)}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Text size="footnote" weight="medium">
              {t('recurrence.change')}
            </Text>
          </Pressable>
        </View>
      </StepChunk>
      <CurrencySheet
        visible={pickingCurrency}
        onClose={() => setPickingCurrency(false)}
        value={currency}
        onSelect={changeCurrency}
      />
    </Screen>
  );
}
