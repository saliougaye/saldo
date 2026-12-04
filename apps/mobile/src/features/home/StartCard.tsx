import type { GettingStarted, StartStepKey } from '@saldo/core';
import { type Href, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { SmallButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { ProgressBar } from '../../components/ProgressBar';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** Where each step's button goes: the forms of the app, as sheets. */
const ROUTES: Record<StartStepKey, Href> = {
  account: '/account/new',
  transaction: '/transaction/add',
  budget: '/budget/new',
  goal: '/goal/new',
};

/** The size of a step's circle (mockup `.e-step .ck`). */
const CHECK = 24;

/**
 * «Per iniziare» (docs/redesign.md 3.1, mockup `checklist`): the four first steps of a new user, the first open
 * one with the filled button. «Nascondi» shows once two steps are done; the choice stays on this device.
 */
export function StartCard({ start, onHide }: { start: GettingStarted; onHide: () => void }) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const next = start.steps.findIndex((step) => !step.done);

  const titleOf = (key: StartStepKey) =>
    ({
      account: t('home.stepAccount'),
      transaction: t('home.stepTransaction'),
      budget: t('home.stepBudget'),
      goal: t('home.stepGoal'),
    })[key];
  const bodyOf = (key: StartStepKey, done: boolean): string | null => {
    if (key === 'account') {
      return done && start.firstAccount !== null
        ? t('home.stepAccountDone', { name: start.firstAccount.name })
        : null;
    }
    return {
      transaction: t('home.stepTransactionBody'),
      budget: t('home.stepBudgetBody'),
      goal: t('home.stepGoalBody'),
    }[key];
  };
  const actionOf = (key: StartStepKey) =>
    ({
      // No word of its own: an account is created, as a goal is.
      account: t('home.stepGoalAction'),
      transaction: t('home.stepTransactionAction'),
      budget: t('home.stepBudgetAction'),
      goal: t('home.stepGoalAction'),
    })[key];

  return (
    <Card padded={false} testID="home-start">
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'baseline',
          gap: 10,
          paddingTop: 14,
          paddingHorizontal: 16,
        }}
      >
        <Text weight="semibold" tracking="tight">
          {t('home.startTitle')}
        </Text>
        <Text size="footnote" color="textMuted" tabular>
          {t('home.startProgress', { done: start.done, count: start.steps.length })}
        </Text>
        {start.canHide ? (
          <Pressable
            testID="home-start-hide"
            accessibilityRole="button"
            hitSlop={12}
            onPress={onHide}
            style={({ pressed }) => ({ marginStart: 'auto', opacity: pressed ? 0.6 : 1 })}
          >
            <Text size="footnote" color="textMuted">
              {t('home.startHide')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 }}>
        <ProgressBar ratio={start.done / start.steps.length} done hideable={false} />
      </View>
      <View style={{ padding: 4, paddingBottom: 8 }}>
        {start.steps.map((step, index) => {
          const body = bodyOf(step.key, step.done);
          const isNext = index === next;
          return (
            <View
              key={step.key}
              testID={`home-step-${step.key}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                borderRadius: theme.radii.input,
                backgroundColor: isNext ? theme.tint(theme.palette.text, 0.03) : 'transparent',
                borderWidth: 1,
                borderColor: isNext ? theme.palette.border : 'transparent',
              }}
            >
              <View
                style={{
                  width: CHECK,
                  height: CHECK,
                  borderRadius: CHECK / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: step.done ? theme.palette.positive : 'transparent',
                  borderWidth: step.done ? 0 : 1.5,
                  borderColor: theme.palette.borderStrong,
                }}
              >
                {step.done ? (
                  <Icon name="check" size={13} color={theme.palette.onAccent} />
                ) : (
                  <Text size="figureNote" color="textMuted" tabular>
                    {index + 1}
                  </Text>
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  size="control"
                  weight="medium"
                  color={step.done ? 'textMuted' : 'text'}
                  style={step.done ? { textDecorationLine: 'line-through' } : undefined}
                >
                  {titleOf(step.key)}
                </Text>
                {body === null ? null : (
                  <Text size="figureNote" color="textMuted" style={{ marginTop: 2 }}>
                    {body}
                  </Text>
                )}
              </View>
              {step.done ? null : (
                <SmallButton
                  testID={`home-step-${step.key}-action`}
                  tone={isNext ? 'ink' : 'ghost'}
                  label={actionOf(step.key)}
                  accessibilityLabel={`${actionOf(step.key)} · ${titleOf(step.key)}`}
                  onPress={() => router.push(ROUTES[step.key])}
                />
              )}
            </View>
          );
        })}
      </View>
    </Card>
  );
}
