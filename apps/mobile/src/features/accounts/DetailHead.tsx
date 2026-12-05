import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** The head of an account or goal detail (mockup `.dh`): the icon, the name and its line, and one thing on the right. */
export function DetailHead({
  icon,
  name,
  subtitle,
  trailing,
}: {
  icon: ReactNode;
  name: string;
  subtitle?: string;
  trailing?: ReactNode;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {icon}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          size="headline"
          weight="semibold"
          tracking="tight"
          numberOfLines={1}
          accessibilityRole="header"
        >
          {name}
        </Text>
        {subtitle === undefined ? null : (
          <Text size="footnote" color="textMuted" numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {trailing}
    </View>
  );
}

/** «Archiviato», «Chiuso»: the state of a read-only detail (mockup `.chip-s`). */
export function StateChip({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: theme.radii.chipSmall,
        backgroundColor: theme.palette.raised,
        borderWidth: 1,
        borderColor: theme.palette.border,
      }}
    >
      <Text size="caption" weight="medium" color="textMuted">
        {label}
      </Text>
    </View>
  );
}
