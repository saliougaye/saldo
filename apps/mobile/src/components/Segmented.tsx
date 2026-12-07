import { Pressable, View } from 'react-native';
import { Text } from '../theme/Text';
import { useTheme } from '../theme/ThemeProvider';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** For the end-to-end flows in `apps/mobile/maestro`. */
  testID?: string;
}

export interface SegmentedProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  /**
   * As wide as its labels (mockup `.seg`, `display: inline-flex`), instead of the full row: the add sheet's
   * kind switch beside «Annulla», the «Periodi» switch beside its title.
   */
  fit?: boolean;
}

/**
 * Segmented control used by the kind switch, period and alert pickers (§6.16, §6.18). The chosen item is a
 * raised card chip on the track (redesign v2 mockups, `.seg button[aria-pressed=true]`).
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  fit = false,
}: SegmentedProps<T>) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={{
        flexDirection: 'row',
        alignSelf: fit ? 'flex-start' : undefined,
        backgroundColor: theme.palette.raised,
        borderRadius: theme.radii.input,
        padding: 3,
        gap: 3,
      }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            testID={option.testID}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            // The segments are 36pt tall and sit shoulder to shoulder, so only the top and bottom
            // can grow; 4 each way reaches the floor without either one stealing its neighbour.
            hitSlop={{ top: 4, bottom: 4 }}
            onPress={() => onChange(option.value)}
            style={{
              flex: fit ? undefined : 1,
              minHeight: fit ? 30 : 36,
              paddingHorizontal: fit ? 12 : 0,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: theme.radii.chipSmall,
              borderWidth: 1,
              borderColor: selected ? theme.palette.border : 'transparent',
              backgroundColor: selected ? theme.palette.card : 'transparent',
              shadowColor: theme.palette.shadow,
              shadowOpacity: selected ? 0.08 : 0,
              shadowRadius: 2,
              shadowOffset: { width: 0, height: 1 },
            }}
          >
            {/*
              One line, centred, shrinking to 80% before it truncates. Four options share ~78pt
              each on a 390pt phone, and "Carta di credito" needs 81% of the footnote size to fit;
              wrapping is what made the selected pill taller than its neighbours and left the text
              flush left.
            */}
            <Text
              size="footnote"
              weight="medium"
              color={selected ? 'text' : 'textMuted'}
              numberOfLines={1}
              adjustsFontSizeToFit={!fit}
              minimumFontScale={0.8}
              style={fit ? undefined : { alignSelf: 'stretch', textAlign: 'center' }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
