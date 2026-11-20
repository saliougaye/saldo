// apps/mobile/src/components/form/DayStepper.tsx
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** ‹ 30 › for a day of the month (mockup `.step2`). It wraps from `max` to `min` and back. */
export function DayStepper({
  value,
  onChange,
  min = 1,
  max = 31,
  decreaseLabel,
  increaseLabel,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  decreaseLabel: string;
  increaseLabel: string;
}) {
  const theme = useTheme();
  const step = (by: number) => {
    const next = value + by;
    onChange(next < min ? max : next > max ? min : next);
  };
  const button = (by: number, icon: 'chevL' | 'chevR', label: string) => (
    <Pressable
      onPress={() => step(by)}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name={icon} size={14} color={theme.palette.textMuted} />
    </Pressable>
  );
  return (
    <View
      accessibilityRole="adjustable"
      accessibilityValue={{ now: value, min, max }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: theme.layout.controlHeight,
        paddingHorizontal: 4,
        borderWidth: 1,
        borderColor: theme.palette.border,
        borderRadius: theme.radii.input,
      }}
    >
      {button(-1, 'chevL', decreaseLabel)}
      <Text size="control" weight="semibold" tabular style={{ minWidth: 28, textAlign: 'center' }}>
        {String(value)}
      </Text>
      {button(1, 'chevR', increaseLabel)}
    </View>
  );
}
