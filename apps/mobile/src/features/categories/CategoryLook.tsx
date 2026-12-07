import { categoryColorNames, categoryIconGroups, type IconName, withCurrent } from '@saldo/ui';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { FormField } from '../../components/form';
import { Icon } from '../../theme/Icon';
import { useTheme } from '../../theme/ThemeProvider';

/** Every category icon, in the order of the groups: the web form offers the same list. */
const ICONS: readonly IconName[] = categoryIconGroups.flatMap((group) => [...group.icons]);

/**
 * «Icona» and «Colore» of a main category, in the sheet (redesign v2, mockup `catform`): an icon grid and a row of
 * swatches. They used to hide behind the preview, in a sheet of their own. An icon outside the library (an import's)
 * shows as one more choice (`withCurrent`).
 */
export function CategoryLook({
  icon,
  colorIndex,
  onChange,
}: {
  icon: IconName;
  colorIndex: number;
  onChange: (look: { icon: IconName; colorIndex: number }) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const colour = theme.categoryColor(colorIndex);
  const tile = theme.layout.iconPick + 4;
  const swatch = theme.layout.swatch + 8;
  return (
    <>
      <FormField label={t('categories.icon')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
          {withCurrent<IconName>(ICONS, icon).map((name) => {
            const on = name === icon;
            return (
              <Pressable
                key={name}
                testID={`category-icon-${name}`}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={name}
                // 36 pt tiles 4 apart: the slop meets in the gap, as the swatches below.
                hitSlop={4}
                onPress={() => onChange({ icon: name, colorIndex })}
                style={({ pressed }) => ({
                  width: tile,
                  height: tile,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: theme.radii.chipSmall,
                  borderWidth: 1,
                  borderColor: on ? theme.palette.text : 'transparent',
                  transform: [{ scale: pressed ? 0.94 : 1 }],
                })}
              >
                <Icon name={name} size={18} color={on ? colour : theme.palette.textMuted} />
              </Pressable>
            );
          })}
        </View>
      </FormField>

      <FormField label={t('categories.colour')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {/* Every colour: a category list needs more of them apart than an account list. */}
          {categoryColorNames.map((name, index) => {
            const on = index === colorIndex;
            const hex = theme.categoryColor(index);
            return (
              <Pressable
                key={name}
                testID={`category-colour-${index}`}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={t(`colors.${name}`)}
                hitSlop={4}
                onPress={() => onChange({ icon, colorIndex: index })}
                style={{
                  width: swatch,
                  height: swatch,
                  borderRadius: swatch / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 2,
                  borderColor: on ? hex : 'transparent',
                }}
              >
                <View
                  style={{
                    width: swatch - 8,
                    height: swatch - 8,
                    borderRadius: (swatch - 8) / 2,
                    backgroundColor: hex,
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      </FormField>
    </>
  );
}
