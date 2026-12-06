import {
  amountBufferToMinor,
  currentPeriod,
  firstRunSummary,
  getCurrency,
  todayLocal,
} from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Screen } from '../../src/components/Screen';
import { useHiddenMoney } from '../../src/features/hidden/hiddenAmounts';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { CHUNK, StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useDefaultAccountName, useFirstRunStep } from '../../src/features/onboarding/steps';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { enterTabs } from '../../src/navigation/history';
import { Icon } from '../../src/theme/Icon';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * «Tutto pronto» (redesign 3.7, E7): what «Inizia» wrote, in one sentence, then «Vai alla Home». It reads the
 * draft, not the database: the write is done, and the draft is what it wrote. No dots and no «Indietro» (A2): the
 * onboarding stack holds only this screen (D2). Home opens with «Per iniziare», and the first-run intro (§6.40)
 * opens over it (Q8).
 */
export default function DoneStep() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { draft } = useOnboarding();
  // D4: the amount follows hidden mode, as every balance does.
  const { format } = useHiddenMoney();
  const defaultName = useDefaultAccountName();
  const { actionLabel } = useFirstRunStep('done');
  const today = useMemo(() => todayLocal(), []);

  let body: string;
  if (draft.path === 'import') {
    // A7: the import path names the rows it brought in, and the period.
    const { range } = currentPeriod(
      { kind: draft.periodKind, startDay: draft.cycleStartDay },
      today,
    );
    body = t('onboarding.doneImportBody', {
      count: draft.importPlan?.transactions.length ?? 0,
      start: formatDayMonth(range.start, locale),
      end: formatDayMonth(range.end, locale),
    });
  } else {
    const summary = firstRunSummary({
      periodKind: draft.periodKind,
      cycleStartDay: draft.cycleStartDay,
      today,
      accountName: draft.accountName,
      accountType: draft.accountType,
      openingBalance: amountBufferToMinor(
        draft.balanceBuffer,
        getCurrency(draft.currency).minorDigits,
      ),
      selectedCategoryKeys: draft.selectedCategoryKeys,
      defaultName,
    });
    body = t('onboarding.doneBody', {
      count: summary.categoryCount,
      account: summary.account.name,
      amount: format(summary.account.balance, draft.currency, locale),
      start: formatDayMonth(summary.range.start, locale),
      end: formatDayMonth(summary.range.end, locale),
    });
  }

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-go-home"
          label={actionLabel}
          onPress={() => enterTabs(router)}
        />
      }
    >
      <StepChunk index={CHUNK.segments}>
        {/* The mockup's `.xdone`: a check in a circle of the positive colour. */}
        <View
          testID="onboarding-done"
          style={{
            marginTop: 24,
            width: theme.layout.iconBoxLarge,
            height: theme.layout.iconBoxLarge,
            borderRadius: theme.radii.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.tint(theme.palette.positive, 0.14),
          }}
        >
          <Icon name="check" size={22} color={theme.palette.positive} />
        </View>
      </StepChunk>
      <StepHeader back={false} title={t('onboarding.doneTitle')} body={body} />
    </Screen>
  );
}
