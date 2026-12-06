// apps/mobile/src/components/form/FormField.tsx
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '../../theme/Text';

/**
 * A label over a control (mockup `.field`). The control is the existing `TextField` or `AmountInput`.
 * `info` goes right after the label: the ⓘ of the concept the field is about (§5.16).
 */
export function FormField({
  label,
  aside,
  info,
  children,
}: {
  label: string;
  aside?: string;
  info?: ReactNode;
  children: ReactNode;
}) {
  const text = (
    <Text size="figureNote" color="textMuted">
      {label}
      {aside === undefined ? null : `  ${aside}`}
    </Text>
  );
  return (
    <View style={{ gap: 8 }}>
      {info === undefined ? (
        text
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {text}
          {info}
        </View>
      )}
      {children}
    </View>
  );
}
