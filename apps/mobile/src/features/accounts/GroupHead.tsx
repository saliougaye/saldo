import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '../../theme/Text';

/** The head of a group card of Conti (mockup `.ch`): the title, a muted meta beside it, and an action on the right. */
export function GroupHead({
  title,
  meta,
  trailing,
}: {
  title: string;
  meta?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
      <Text weight="semibold" tracking="tight" accessibilityRole="header">
        {title}
      </Text>
      <View style={{ flex: 1, minWidth: 0 }}>
        {typeof meta === 'string' ? (
          <Text size="footnote" color="textMuted" numberOfLines={1}>
            {meta}
          </Text>
        ) : (
          meta
        )}
      </View>
      {trailing}
    </View>
  );
}
