// apps/mobile/src/components/form/CategoryGrid.tsx
import type { IconName } from '@saldo/ui';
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

/** Categories in three columns (mockup `.cats` on the phone). One is chosen. */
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
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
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
              // Three columns with two 6 px gaps between them.
              width: '32%',
              flexGrow: 1,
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
