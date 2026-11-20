// apps/mobile/src/components/form/TypeChip.tsx
import type { IconName } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** The chosen account type with «Cambia» (mockup `.tychip`). Without `onChange` it only shows the type. */
export function TypeChip({
  icon,
  colour,
  label,
  changeLabel,
  onChange,
}: {
  icon: IconName;
  colour: string;
  label: string;
  changeLabel?: string;
  onChange?: () => void;
}) {
  const theme = useTheme();
  const editable = changeLabel !== undefined && onChange !== undefined;
  return (
    <Pressable
      onPress={onChange}
      disabled={!editable}
      accessibilityRole={editable ? 'button' : undefined}
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        height: theme.layout.typeChipHeight,
        paddingLeft: 4,
        paddingRight: 10,
        borderWidth: 1,
        borderColor: theme.palette.border,
        borderRadius: theme.radii.pill,
      }}
    >
      <View
        style={{
          width: theme.layout.figureIcon,
          height: theme.layout.figureIcon,
          borderRadius: theme.layout.figureIcon / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: `${colour}21`,
        }}
      >
        <Icon name={icon} size={14} color={colour} />
      </View>
      <Text size="choice" weight="medium">
        {label}
      </Text>
      {editable ? (
        <Text size="figureNote" color="textMuted">
          {changeLabel}
        </Text>
      ) : null}
    </Pressable>
  );
}
