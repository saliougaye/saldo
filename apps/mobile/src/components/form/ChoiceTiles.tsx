// apps/mobile/src/components/form/ChoiceTiles.tsx
import type { IconName } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

export interface ChoiceTile<V extends string> {
  value: V;
  title: string;
  note: string;
  icon?: IconName;
  /** A hex colour for the icon. */
  colour?: string;
  testID?: string;
}

/** Tiles that pick one value, two in a row (mockup `.kind` and `.ptile` on the phone). */
export function ChoiceTiles<V extends string>({
  tiles,
  selected,
  onSelect,
}: {
  tiles: readonly ChoiceTile<V>[];
  selected: V | null;
  onSelect: (value: V) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {tiles.map((tile) => {
        const on = tile.value === selected;
        const tint = tile.colour ?? theme.palette.text;
        return (
          <Pressable
            key={tile.value}
            testID={tile.testID}
            onPress={() => onSelect(tile.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={({ pressed }) => ({
              width: '48%',
              flexGrow: 1,
              gap: 4,
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: theme.radii.button,
              borderWidth: on ? 2 : 1,
              borderColor: on ? theme.palette.text : theme.palette.border,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            })}
          >
            {tile.icon === undefined ? (
              <View
                style={{
                  width: theme.layout.choiceDot,
                  height: theme.layout.choiceDot,
                  marginBottom: 4,
                  borderRadius: theme.layout.choiceDot / 2,
                  borderWidth: on ? 4 : 1.5,
                  borderColor: on ? theme.palette.text : theme.palette.borderStrong,
                }}
              />
            ) : (
              <View
                style={{
                  width: theme.layout.figureIcon,
                  height: theme.layout.figureIcon,
                  marginBottom: 6,
                  borderRadius: theme.layout.figureIcon / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: `${tint}21`,
                }}
              >
                <Icon name={tile.icon} size={14} color={tint} />
              </View>
            )}
            <Text size="choice" weight="semibold">
              {tile.title}
            </Text>
            <Text size="choiceNote" color="textMuted">
              {tile.note}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
