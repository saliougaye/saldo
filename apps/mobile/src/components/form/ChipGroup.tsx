// apps/mobile/src/components/form/ChipGroup.tsx
import type { IconName } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

export interface ChipOption<V extends string> {
  value: V;
  label: string;
  icon?: IconName;
  /** A hex colour: tinted when chosen. */
  colour?: string;
}

/** Chips (mockup `.chip`). A chosen chip is inverted ink, or tinted when it has a colour. */
export function ChipGroup<V extends string>({
  options,
  selected,
  onToggle,
}: {
  options: readonly ChipOption<V>[];
  selected: readonly V[];
  onToggle: (value: V) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {options.map((option) => {
        const on = selected.includes(option.value);
        const tinted = on && option.colour !== undefined;
        const background = !on ? 'transparent' : tinted ? `${option.colour}1F` : theme.palette.text;
        const border = !on
          ? theme.palette.border
          : tinted
            ? (option.colour ?? theme.palette.text)
            : theme.palette.text;
        const ink = on && !tinted ? theme.palette.bg : theme.palette.text;
        return (
          <Pressable
            key={option.value}
            onPress={() => onToggle(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              height: theme.layout.chipHeight,
              paddingHorizontal: 11,
              borderRadius: theme.radii.pill,
              borderWidth: 1,
              borderColor: border,
              backgroundColor: background,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            })}
          >
            {/* The colour shows as a dot only on a chip without an icon: one marker, not two (mockup `.xcats`). */}
            {option.colour === undefined || option.icon !== undefined ? null : (
              <View
                style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: option.colour }}
              />
            )}
            {option.icon === undefined ? null : <Icon name={option.icon} size={14} color={ink} />}
            <Text size="footnote" style={{ color: ink }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
