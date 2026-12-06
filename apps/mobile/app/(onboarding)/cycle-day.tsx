import { CYCLE_START_DAY_CHOICES, periodContaining, todayLocal } from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { Screen } from '../../src/components/Screen';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { CHUNK, StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/** The grid lays the choices out a week to a row, as a calendar does. */
const DAYS_PER_ROW = 7;

/** `CYCLE_START_DAY_CHOICES` (redesign 3.7 E9) in rows: the app never writes the last day itself. */
const ROWS = Array.from(
  { length: Math.ceil(CYCLE_START_DAY_CHOICES.length / DAYS_PER_ROW) },
  (_, row) => CYCLE_START_DAY_CHOICES.slice(row * DAYS_PER_ROW, (row + 1) * DAYS_PER_ROW),
);

/**
 * §6.29, only for the pay cycle: the day it starts. A step and a dot of its own (redesign 3.7, E7).
 */
export default function CycleDayStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('cycleDay');
  const [day, setDay] = useState(draft.cycleStartDay);
  const today = useMemo(() => todayLocal(), []);
  const range = periodContaining({ kind: 'cycle', startDay: day }, today);

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-cycle-day-continue"
          label={step.actionLabel}
          onPress={() => {
            setDraft({ cycleStartDay: day });
            step.goNext();
          }}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.cycleTitle')}
        body={t('onboarding.cycleBody')}
      />
      <StepChunk>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={t('period.cycleStartDay')}
          style={{ gap: 6 }}
        >
          {ROWS.map((row) => (
            <View key={row[0]} style={{ flexDirection: 'row', gap: 6 }}>
              {row.map((value) => {
                const selected = value === day;
                return (
                  <Pressable
                    key={value}
                    testID={`onboarding-cycle-day-${value}`}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={String(value)}
                    // Seven equal keys fill the row.
                    hitSlop={3}
                    onPress={() => setDay(value)}
                    style={({ pressed }) => ({
                      flex: 1,
                      height: 40,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: theme.radii.chipSmall,
                      backgroundColor: selected ? theme.palette.accent : theme.palette.raised,
                      transform: [{ scale: pressed ? 0.96 : 1 }],
                    })}
                  >
                    <Text size="footnote" tabular color={selected ? 'onAccent' : 'text'}>
                      {value}
                    </Text>
                  </Pressable>
                );
              })}
              {/* A short last row keeps its keys the width of the keys above. */}
              {Array.from({ length: DAYS_PER_ROW - row.length }, (_, index) => (
                // Empty cells never reorder; the position is the identity.
                // biome-ignore lint/suspicious/noArrayIndexKey: positional by nature
                <View key={`pad-${index}`} style={{ flex: 1 }} />
              ))}
            </View>
          ))}
        </View>
      </StepChunk>
      <StepChunk index={CHUNK.content + 1}>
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
            {t('onboarding.cycleTimeline', {
              start: formatDayMonth(range.start, locale),
              end: formatDayMonth(range.end, locale),
            })}
          </Text>
        </View>
      </StepChunk>
    </Screen>
  );
}
