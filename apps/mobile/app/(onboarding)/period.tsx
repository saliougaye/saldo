import { PERIOD_KINDS, type PeriodKind, periodContaining, todayLocal } from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ChoiceTiles } from '../../src/components/form';
import { Screen } from '../../src/components/Screen';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { CHUNK, StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * §6.29: how the user tracks spending, as the mockup's tiles (redesign 3.7, D5), in `PERIOD_KINDS` order (A15).
 * The month is the default (E8). The pay cycle asks a second question on a screen of its own (`cycle-day`), so the
 * dots and the next step follow the tile.
 */
export default function PeriodStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { draft, setDraft } = useOnboarding();
  const [kind, setKind] = useState<PeriodKind>(draft.periodKind);
  const step = useFirstRunStep('period', kind);
  const today = useMemo(() => todayLocal(), []);
  // D8: every kind shows what it means today; the pay cycle with the draft's day.
  const range = periodContaining({ kind, startDay: draft.cycleStartDay }, today);

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-period-continue"
          label={step.actionLabel}
          onPress={() => {
            setDraft({ periodKind: kind });
            step.goNext();
          }}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.periodTitle')}
        body={t('onboarding.periodBody')}
      />
      <StepChunk>
        <View accessibilityRole="radiogroup" accessibilityLabel={t('period.kind')}>
          <ChoiceTiles
            tiles={PERIOD_KINDS.map((value) => ({
              value,
              title: t(`period.kind_${value}`),
              note: t(`period.kindBody_${value}`),
              testID: `onboarding-period-${value}`,
            }))}
            selected={kind}
            onSelect={setKind}
          />
        </View>
      </StepChunk>
      <StepChunk index={CHUNK.content + 1}>
        {/* The mockup's `.xtl`: what the choice means today, in a raised box under the tiles. */}
        <View
          style={{
            marginTop: 12,
            paddingHorizontal: theme.layout.cardPadding,
            paddingVertical: 12,
            borderRadius: theme.radii.input,
            backgroundColor: theme.palette.raised,
          }}
        >
          <Text color="textMuted" size="footnote">
            {t('onboarding.periodTimeline', {
              start: formatDayMonth(range.start, locale),
              end: formatDayMonth(range.end, locale),
            })}
          </Text>
        </View>
      </StepChunk>
    </Screen>
  );
}
