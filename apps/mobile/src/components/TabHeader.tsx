// apps/mobile/src/components/TabHeader.tsx
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '../theme/Text';

/**
 * The head of a tab in redesign v2: the big title on the left, and on the right the period pill
 * (Statistiche, Transazioni) or a button («+» on Conti).
 */
export function TabHeader({ title, trailing }: { title: string; trailing?: ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        // The `Screen` around it already holds the side padding.
        paddingVertical: 10,
      }}
    >
      <Text size="periodTitle" weight="semibold" tracking="tighter" accessibilityRole="header">
        {title}
      </Text>
      {trailing}
    </View>
  );
}
