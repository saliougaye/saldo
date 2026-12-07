import type { GoalView } from '@saldo/core';
import { mascot } from '@saldo/ui';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { MascotCelebrate } from '../../components/Mascot';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useGoalText } from './useGoalText';

type Choice = 'free' | 'spent';

/**
 * «Chiudi obiettivo» (redesign 3.5, D6, §6.38): what happens to the money set aside. «Tornano liberi» returns it to
 * the account; «Li ho spesi» opens the expense form, filled in. An empty goal only confirms. A reached goal opens
 * with Rocky celebrating (§13). The confirm stays off until a choice.
 */
export function CloseGoalConfirm({
  visible,
  view,
  onCancel,
  onFree,
  onSpent,
}: {
  visible: boolean;
  view: GoalView;
  onCancel: () => void;
  /** «Tornano liberi», and the close of an empty goal. */
  onFree: () => void;
  /** «Li ho spesi»: the caller opens the expense form. */
  onSpent: () => void;
}) {
  const theme = useTheme();
  const text = useGoalText();
  const { t } = text;
  const [choice, setChoice] = useState<Choice | null>(null);
  const balance = view.progress.saved;
  const funded = balance > 0;
  const amount = text.money(balance);

  // Each opening asks again.
  useEffect(() => {
    if (visible) setChoice(null);
  }, [visible]);

  const radio = (value: Choice, title: string, hint: string) => {
    const on = choice === value;
    return (
      <Pressable
        testID={`goal-close-${value}`}
        onPress={() => setChoice(value)}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 10,
          paddingHorizontal: 12,
          borderRadius: theme.radii.button,
          borderWidth: on ? 2 : 1,
          borderColor: on ? theme.palette.text : theme.palette.border,
        }}
      >
        {/* The radio at the end, as the account list of the forms (mockup `f-close`). */}
        <View style={{ flex: 1, gap: 2 }}>
          <Text size="choice" weight="medium">
            {title}
          </Text>
          <Text size="choiceNote" color="textMuted">
            {hint}
          </Text>
        </View>
        <View
          style={{
            width: theme.layout.radioDot,
            height: theme.layout.radioDot,
            borderRadius: theme.layout.radioDot / 2,
            borderWidth: on ? 5 : 1.5,
            borderColor: on ? theme.palette.text : theme.palette.borderStrong,
          }}
        />
      </Pressable>
    );
  };

  return (
    <ConfirmDialog
      visible={visible}
      title={t('goals.closeConfirmTitle', { name: view.account.name })}
      confirmLabel={t('goals.close')}
      cancelLabel={t('common.cancel')}
      confirmTestID="goal-close-confirm"
      confirmDisabled={funded && choice === null}
      onConfirm={() => {
        if (funded && choice === 'spent') onSpent();
        else onFree();
      }}
      onCancel={onCancel}
    >
      {view.progress.state === 'reached' ? (
        <View style={{ alignItems: 'center' }}>
          <MascotCelebrate size={mascot.celebrateSize} />
        </View>
      ) : null}
      <Text size="footnote" color="textMuted">
        {funded ? t('goals.closeQuestion', { amount }) : t('goals.closeEmpty')}
      </Text>
      {funded ? (
        <View style={{ gap: 8 }}>
          {radio(
            'free',
            t('goals.closeFree', { name: view.parent?.name ?? '' }),
            t('goals.closeFreeHint'),
          )}
          {radio('spent', t('goals.closeSpent', { amount }), t('goals.closeSpentHint'))}
        </View>
      ) : null}
    </ConfirmDialog>
  );
}
