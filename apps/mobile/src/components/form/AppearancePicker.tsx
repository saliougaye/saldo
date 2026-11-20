// apps/mobile/src/components/form/AppearancePicker.tsx
import type { IconName } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { useTheme } from '../../theme/ThemeProvider';

/** «Colore e icona» (mockup `.swrow`): colour dots, then the icon tiles. They wrap on a narrow screen. */
export function AppearancePicker<C extends string, I extends IconName>({
  colours,
  colour,
  onColour,
  icons,
  icon,
  onIcon,
  nameOf,
}: {
  colours: readonly { value: C; hex: string }[];
  colour: C;
  onColour: (value: C) => void;
  icons: readonly I[];
  icon: I;
  onIcon: (value: I) => void;
  nameOf: (value: C | I) => string;
}) {
  const theme = useTheme();
  const size = theme.layout.swatch;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
      {colours.map((option) => {
        const on = option.value === colour;
        return (
          <Pressable
            key={option.value}
            onPress={() => onColour(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={nameOf(option.value)}
            style={{
              width: size + 8,
              height: size + 8,
              borderRadius: (size + 8) / 2,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 2,
              borderColor: on ? option.hex : 'transparent',
            }}
          >
            <View
              style={{
                width: size - 2,
                height: size - 2,
                borderRadius: size / 2,
                backgroundColor: option.hex,
              }}
            />
          </Pressable>
        );
      })}
      <View
        style={{ width: 1, height: 20, marginHorizontal: 6, backgroundColor: theme.palette.border }}
      />
      {icons.map((name) => {
        const on = name === icon;
        return (
          <Pressable
            key={name}
            onPress={() => onIcon(name)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={nameOf(name)}
            style={{
              width: theme.layout.iconPick,
              height: theme.layout.iconPick,
              borderRadius: theme.radii.chipSmall,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: on ? theme.palette.text : 'transparent',
            }}
          >
            <Icon name={name} size={16} color={on ? theme.palette.text : theme.palette.textMuted} />
          </Pressable>
        );
      })}
    </View>
  );
}
