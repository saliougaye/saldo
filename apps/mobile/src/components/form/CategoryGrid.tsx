// apps/mobile/src/components/form/CategoryGrid.tsx
import type { IconName } from '@saldo/ui';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

export interface CategoryOption {
  id: string;
  name: string;
  icon: IconName;
  /** A hex colour. */
  colour: string;
  disabled?: boolean;
  /** Under the name, muted: «Ha già un budget». */
  note?: string;
  testID?: string;
}

/** The gap between two tiles, across and down. */
const GAP = 6;
const COLUMNS = 3;

/**
 * Categories in three equal columns (mockup `.cats.c3`). One is chosen. A tile is a third of the measured row: with
 * `flexGrow` the last row stretched to two wide tiles (round 2, nuovo G11).
 */
export function CategoryGrid({
  categories,
  selected,
  onSelect,
}: {
  categories: readonly CategoryOption[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const theme = useTheme();
  const [rowWidth, setRowWidth] = useState<number | null>(null);
  const tileWidth = rowWidth === null ? null : (rowWidth - GAP * (COLUMNS - 1)) / COLUMNS;
  return (
    <View
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}
      onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
    >
      {categories.map((category) => {
        const on = category.id === selected;
        return (
          <Pressable
            key={category.id}
            testID={category.testID}
            onPress={() => onSelect(category.id)}
            disabled={category.disabled === true}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: category.disabled === true }}
            style={({ pressed }) => ({
              width: tileWidth ?? '31%',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              height: theme.layout.categoryCell,
              paddingLeft: 6,
              paddingRight: 10,
              borderRadius: theme.radii.input,
              borderWidth: on ? 2 : 1,
              borderColor: on ? category.colour : theme.palette.border,
              backgroundColor: on ? `${category.colour}17` : 'transparent',
              opacity: category.disabled === true ? 0.4 : 1,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            })}
          >
            <View
              style={{
                width: theme.layout.categoryIcon,
                height: theme.layout.categoryIcon,
                borderRadius: theme.layout.categoryIcon / 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: `${category.colour}21`,
              }}
            >
              <Icon name={category.icon} size={14} color={category.colour} />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text size="footnote" numberOfLines={1}>
                {category.name}
              </Text>
              {category.note === undefined ? null : (
                <Text size="caption" color="textMuted" numberOfLines={1}>
                  {category.note}
                </Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
