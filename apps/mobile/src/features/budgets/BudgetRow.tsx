import type { BudgetView } from '@saldo/core';
import type { IconName } from '@saldo/ui';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { IconBox } from '../../components/ListRow';
import { ProgressBar } from '../../components/ProgressBar';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** The status after «x di y» (mockup `.bud-row`): what the budget is doing today. */
export function budgetStatusKey(view: BudgetView): {
  key: string;
  attention: boolean;
} {
  if (!view.open) return { key: 'targets.closedMeta', attention: false };
  if (view.overLimit) return { key: 'targets.overLimitMeta', attention: true };
  if (view.overPace) return { key: 'targets.overPaceMeta', attention: true };
  return { key: 'targets.inLine', attention: false };
}

/**
 * One budget of Profilo → Budget (redesign v2, mockup `budget`): the category icon, «309 € di 480 € · in linea», a
 * bar in the category's colour under the text, and a chevron. Over the pace or the limit, the status and the bar take
 * the attention colour (the palette has no orange: «sopra il ritmo» is the strong neutral, as on Home).
 */
export function BudgetRow({
  view,
  colour,
  money,
  onPress,
}: {
  view: BudgetView;
  /** The category's colour. */
  colour: string;
  money: (minor: number) => string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const status = budgetStatusKey(view);
  const spentOf = t('targets.spentOf', {
    amount: money(view.spent),
    limit: money(view.limitWithCarry),
  });
  return (
    <Pressable
      testID={`budget-row-${view.budget.id}`}
      accessibilityRole="button"
      accessibilityLabel={t('targets.itemLabel', {
        name: view.budget.name,
        amount: money(view.spent),
        limit: money(view.limitWithCarry),
        status: t(status.key),
      })}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 10,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <IconBox name={view.budget.icon as IconName} colour={colour} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text numberOfLines={1}>{view.budget.name}</Text>
        <Text size="footnote" color="textMuted" numberOfLines={1}>
          {`${spentOf} · `}
          <Text
            size="footnote"
            color={status.attention ? 'accent' : 'textMuted'}
            weight={status.attention ? 'medium' : 'regular'}
          >
            {t(status.key)}
          </Text>
        </Text>
        <View style={{ marginTop: 6 }}>
          <ProgressBar
            ratio={view.ratio}
            overPace={view.overPace || view.overLimit}
            fillColor={colour}
          />
        </View>
      </View>
      <Icon name="chevR" size={16} color={theme.palette.textFaint} />
    </Pressable>
  );
}
