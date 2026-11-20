// apps/mobile/src/components/PeriodPill.tsx
import { Pressable, View } from 'react-native';
import { Icon } from '../theme/Icon';
import { Text } from '../theme/Text';
import { useTheme } from '../theme/ThemeProvider';

export interface PeriodPillProps {
  label: string;
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  previousLabel: string;
  nextLabel: string;
}

/** The ‹ period › control of the tab head (redesign v2, docs/redesign.md 2.1). */
export function PeriodPill({
  label,
  onPrevious,
  onNext,
  previousLabel,
  nextLabel,
}: PeriodPillProps) {
  const theme = useTheme();
  const step = (onPress: (() => void) | null, icon: 'chevL' | 'chevR', a11y: string) => (
    <Pressable
      onPress={onPress ?? undefined}
      disabled={onPress === null}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={8}
      style={({ pressed }) => ({
        width: theme.layout.periodPillButton,
        height: theme.layout.periodPillButton,
        borderRadius: theme.radii.iconBox,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: onPress === null ? 0.35 : pressed ? 0.6 : 1,
      })}
    >
      <Icon name={icon} size={16} color={theme.palette.textMuted} />
    </Pressable>
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        height: theme.layout.periodPillHeight,
        paddingHorizontal: 2,
        borderWidth: 1,
        borderColor: theme.palette.border,
        borderRadius: theme.radii.input,
      }}
    >
      {step(onPrevious, 'chevL', previousLabel)}
      <Text size="periodPill" weight="medium" tabular style={{ paddingHorizontal: 4 }}>
        {label}
      </Text>
      {step(onNext, 'chevR', nextLabel)}
    </View>
  );
}
