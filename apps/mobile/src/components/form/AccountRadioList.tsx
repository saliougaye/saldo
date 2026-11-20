// apps/mobile/src/components/form/AccountRadioList.tsx
import type { IconName } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

export interface AccountChoice {
  id: string;
  name: string;
  note: string;
  icon: IconName;
  /** A hex colour. */
  colour: string;
}

/** «In quale conto» (mockup `.accpick`): one account, with its icon, name, a note and a radio. */
export function AccountRadioList({
  accounts,
  selected,
  onSelect,
}: {
  accounts: readonly AccountChoice[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const theme = useTheme();
  const dot = theme.layout.radioDot;
  return (
    <View style={{ gap: 6 }}>
      {accounts.map((account) => {
        const on = account.id === selected;
        return (
          <Pressable
            key={account.id}
            onPress={() => onSelect(account.id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingVertical: 8,
              paddingLeft: 8,
              paddingRight: 12,
              borderRadius: theme.radii.button,
              borderWidth: on ? 2 : 1,
              borderColor: on ? theme.palette.text : theme.palette.border,
            }}
          >
            <View
              style={{
                width: theme.layout.figureIcon,
                height: theme.layout.figureIcon,
                borderRadius: theme.layout.figureIcon / 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: `${account.colour}21`,
              }}
            >
              <Icon name={account.icon} size={14} color={account.colour} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text size="choice" weight="medium" numberOfLines={1}>
                {account.name}
              </Text>
              <Text size="choiceNote" color="textMuted" numberOfLines={1}>
                {account.note}
              </Text>
            </View>
            <View
              style={{
                width: dot,
                height: dot,
                borderRadius: dot / 2,
                borderWidth: on ? 5 : 1.5,
                borderColor: on ? theme.palette.text : theme.palette.borderStrong,
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
