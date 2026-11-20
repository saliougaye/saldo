// apps/mobile/src/components/form/LiveSummary.tsx
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * The live box at the bottom of a form (mockup `.live`). The caller passes the text; nested
 * `<Text weight="semibold" color="text">` marks the figures.
 */
export function LiveSummary({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: theme.radii.input,
        backgroundColor: theme.palette.raised,
      }}
    >
      <Text size="choice" color="textMuted">
        {children}
      </Text>
    </View>
  );
}
