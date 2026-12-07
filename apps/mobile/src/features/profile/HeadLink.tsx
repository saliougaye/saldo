import type { IconName } from '@saldo/ui';
import { Pressable } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * The text action in the head of a Profile list card (mockup `.ch a`): «+ Nuovo budget», «+ Nuovo tag», «Apri in
 * Conti ›». A plus leads, a chevron trails. The visual is one line of text; `hitSlop` keeps the 44 pt target.
 */
export function HeadLink({
  label,
  onPress,
  lead,
  trail,
  testID,
}: {
  label: string;
  onPress: () => void;
  lead?: IconName;
  trail?: IconName;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={12}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {lead === undefined ? null : <Icon name={lead} size={14} color={theme.palette.textMuted} />}
      <Text size="footnote" color="textMuted">
        {label}
      </Text>
      {trail === undefined ? null : <Icon name={trail} size={14} color={theme.palette.textMuted} />}
    </Pressable>
  );
}
