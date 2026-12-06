import { accountNameForType, FIRST_RUN_ACCOUNT_TYPES, type FirstRunAccountType } from '@saldo/core';
import { accountTypeColorIndex, accountTypeIcons } from '@saldo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ChoiceTiles } from '../../src/components/form';
import { Screen } from '../../src/components/Screen';
import { TextField } from '../../src/components/TextField';
import { InfoButton } from '../../src/features/guide/InfoButton';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { CHUNK, StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useDefaultAccountName, useFirstRunStep } from '../../src/features/onboarding/steps';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * §6.29: what the first account *is* (redesign 3.7, E10). The four tiles first, then the name, which follows the
 * type until the user types one (`accountNameForType`, D6). Its balance and currency are the next step.
 */
export default function AccountDetailsStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('account');
  const defaultName = useDefaultAccountName();
  const [type, setType] = useState<FirstRunAccountType>(draft.accountType);
  // An empty draft name is the default of the type (A3): show it, so the user sees what will be saved.
  const [name, setName] = useState(
    draft.accountName.length > 0 ? draft.accountName : defaultName(draft.accountType),
  );

  const pick = (next: FirstRunAccountType) => {
    setName(accountNameForType({ name, from: type, to: next, defaultName }));
    setType(next);
  };

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-account-continue"
          label={step.actionLabel}
          onPress={() => {
            // As typed: the write trims it, and an empty name takes the default (A3).
            setDraft({ accountName: name, accountType: type });
            step.goNext();
          }}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.accountTitle')}
        body={t('onboarding.accountBody')}
      />
      <StepChunk>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text size="footnote" color="textMuted">
              {t('onboarding.accountType')}
            </Text>
            <InfoButton concept="accountTypes" />
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('onboarding.accountType')}>
            <ChoiceTiles
              tiles={FIRST_RUN_ACCOUNT_TYPES.map((value) => ({
                value,
                title: t(`accountTypes.${value}`),
                note: t(`accounts.typeHint.${value}`),
                icon: accountTypeIcons[value],
                colour: theme.categoryColor(accountTypeColorIndex[value]),
                testID: `onboarding-account-type-${value}`,
              }))}
              selected={type}
              onSelect={pick}
            />
          </View>
        </View>
      </StepChunk>
      <StepChunk index={CHUNK.content + 1}>
        <View style={{ marginTop: 16 }}>
          <TextField
            testID="onboarding-account-name"
            label={t('onboarding.accountName')}
            placeholder={defaultName(type)}
            value={name}
            onChangeText={setName}
          />
        </View>
      </StepChunk>
    </Screen>
  );
}
