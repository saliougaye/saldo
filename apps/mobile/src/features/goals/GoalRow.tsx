import type { GoalView } from '@saldo/core';
import type { IconName } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { TargetRing } from '../../components/TargetRing';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useGoalText } from './useGoalText';

/** The ring of a goal row (mockup `gring`). */
const RING = 40;

/**
 * One open goal of Profilo → Obiettivi (redesign v2, mockup `obiettivi`): the ring, the name, «1250 € di 3500 € ·
 * entro 31 ago 2027», the state at the end («120 € indietro», «nei tempi», «Raggiunto»), and a chevron.
 */
export function GoalRow({ view, onPress }: { view: GoalView; onPress: () => void }) {
  const theme = useTheme();
  const text = useGoalText();
  const tone = text.tone(view);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text.label(view)}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 62,
        paddingVertical: 8,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <TargetRing
        size={RING}
        ratio={view.progress.ratio}
        pace={text.pace(view)}
        tone={tone}
        icon={view.account.icon as IconName}
        colour={theme.categoryColor(view.account.colorIndex)}
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1}>{view.account.name}</Text>
        <Text size="footnote" color="textMuted" numberOfLines={2}>
          {`${text.t('goals.savedOf', {
            saved: text.money(view.progress.saved),
            target: text.money(view.progress.target),
          })} · ${text.meta(view)}`}
        </Text>
      </View>
      <Text
        size="footnote"
        color={tone === 'attention' ? 'accent' : tone === 'done' ? 'positive' : 'textMuted'}
        weight={tone === 'plain' ? 'regular' : 'medium'}
        numberOfLines={1}
        style={{ maxWidth: '40%' }}
      >
        {text.status(view)}
      </Text>
      <Icon name="chevR" size={16} color={theme.palette.textFaint} />
    </Pressable>
  );
}
