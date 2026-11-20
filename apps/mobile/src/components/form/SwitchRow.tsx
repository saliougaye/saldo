// apps/mobile/src/components/form/SwitchRow.tsx
import { View } from 'react-native';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { Toggle } from '../Toggle';

/** A bordered row with a title, a hint and the existing `Toggle` (mockup `.tglrow`). */
export function SwitchRow({
  title,
  hint,
  checked,
  onChange,
}: {
  title: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: theme.palette.border,
        borderRadius: theme.radii.button,
      }}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <Text size="control" weight="medium">
          {title}
        </Text>
        {hint === undefined ? null : (
          <Text size="figureNote" color="textMuted">
            {hint}
          </Text>
        )}
      </View>
      <Toggle value={checked} onChange={onChange} accessibilityLabel={title} />
    </View>
  );
}
