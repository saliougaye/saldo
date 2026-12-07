import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Card } from '../../components/Card';
import { Text } from '../../theme/Text';

/**
 * A chart card of Statistics (mockup `.card` + `.ch`): the title, what sits beside it (a meta line, a control,
 * the key figure), then the chart.
 */
export function ChartCard({
  title,
  aside,
  asideAfterTitle = false,
  testID,
  children,
}: {
  title: string;
  aside?: ReactNode;
  /** The aside right after the title instead of at the end of the row («Periodi» + «Uscite | Restano»). */
  asideAfterTitle?: boolean;
  testID?: string;
  children: ReactNode;
}) {
  return (
    <Card testID={testID} style={{ gap: 14 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
          minHeight: 24,
        }}
      >
        <Text
          weight="semibold"
          tracking="tight"
          accessibilityRole="header"
          numberOfLines={1}
          style={{ flexShrink: 1 }}
        >
          {title}
        </Text>
        {aside === undefined ? null : (
          <View
            style={{
              marginStart: asideAfterTitle ? 4 : 'auto',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {aside}
          </View>
        )}
      </View>
      {children}
    </Card>
  );
}
