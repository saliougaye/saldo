import {
  categoryColorNames,
  categoryIconGroups,
  ICON_NAMES,
  type IconName,
  withCurrent,
} from '@saldo/ui';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { FormField } from '../../components/form';
import { Sheet } from '../../components/Sheet';
import { TextField } from '../../components/TextField';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * The short set of the sheet, in the mockup's order (`profilo.html` `CIC`, 22 icons, about three rows): the whole
 * library inline pushed «Colore», the budget and «Archivia» far below the fold (round 2 R2). The rest is one tap
 * away, in «Altre icone».
 */
const SHORT_LIST: readonly IconName[] = [
  'cart',
  'utensils',
  'car',
  'bag',
  'house',
  'zap',
  'monitor',
  'pill',
  'ticket',
  'cap',
  'briefcase',
  'repeat',
  'gift',
  'plane',
  'bike',
  'shield',
  'coins',
  'card',
  'piggy',
  'trend',
  'tag',
  'wallet',
];

/**
 * «Icona» and «Colore» of a main category, in the sheet (redesign v2, mockup `catform`): a short icon grid and a row
 * of swatches. «Altre icone» opens the whole library, by group and with a search. An icon outside the short set (one
 * picked there, or an import's) shows as one more choice (`withCurrent`).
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
  const [library, setLibrary] = useState(false);
  return (
    <>
      <FormField label={t('categories.icon')}>
        <IconGrid
          names={withCurrent<IconName>(SHORT_LIST, icon)}
          selected={icon}
          colour={colour}
          size={tile}
          testIDPrefix="category-icon"
          onSelect={(name) => onChange({ icon: name, colorIndex })}
        />
        <Pressable
          testID="category-more-icons"
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => setLibrary(true)}
          style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4 }}
        >
          <Text size="footnote" weight="medium">
            {t('categories.moreIcons')}
          </Text>
          <Icon name="chevR" size={14} color={theme.palette.textMuted} />
        </Pressable>
      </FormField>
      <IconLibrary
        visible={library}
        selected={icon}
        colour={colour}
        size={tile}
        onClose={() => setLibrary(false)}
        onSelect={(name) => {
          onChange({ icon: name, colorIndex });
          setLibrary(false);
        }}
      />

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

/** A wrapping grid of icon tiles; the chosen one has an ink border and takes the category colour. */
function IconGrid({
  names,
  selected,
  colour,
  size,
  testIDPrefix,
  onSelect,
}: {
  names: readonly IconName[];
  selected: IconName;
  colour: string;
  size: number;
  testIDPrefix: string;
  onSelect: (name: IconName) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      {names.map((name) => {
        const on = name === selected;
        return (
          <Pressable
            key={name}
            testID={`${testIDPrefix}-${name}`}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={name}
            // 36 pt tiles 4 apart: the slop meets in the gap, as the swatches.
            hitSlop={4}
            onPress={() => onSelect(name)}
            style={({ pressed }) => ({
              width: size,
              height: size,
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
  );
}

/** «Altre icone»: every category icon by group, and a search over the whole icon set. A pick closes it. */
function IconLibrary({
  visible,
  selected,
  colour,
  size,
  onClose,
  onSelect,
}: {
  visible: boolean;
  selected: IconName;
  colour: string;
  size: number;
  onClose: () => void;
  onSelect: (name: IconName) => void;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (normalized.length === 0) return null;
    return ICON_NAMES.filter((name) => name.toLowerCase().includes(normalized));
  }, [query]);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onDismissed={() => setQuery('')}
      title={t('categories.moreIcons')}
      tall
    >
      <TextField
        testID="category-icon-search"
        label={t('categories.iconSearch')}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        autoCapitalize="none"
      />
      <ScrollView
        style={{ maxHeight: 380 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {results === null ? (
          <View style={{ gap: 12 }}>
            {categoryIconGroups.map((group) => (
              <View key={group.key} style={{ gap: 6 }}>
                <Text size="caption" color="textFaint">
                  {t(`iconGroups.${group.key}`)}
                </Text>
                <IconGrid
                  names={group.icons}
                  selected={selected}
                  colour={colour}
                  size={size}
                  testIDPrefix="category-library-icon"
                  onSelect={onSelect}
                />
              </View>
            ))}
          </View>
        ) : (
          <IconGrid
            names={results}
            selected={selected}
            colour={colour}
            size={size}
            testIDPrefix="category-library-icon"
            onSelect={onSelect}
          />
        )}
      </ScrollView>
    </Sheet>
  );
}
